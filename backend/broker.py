"""Brokerage sync through SnapTrade (Robinhood, Fidelity, Schwab, Vanguard, ...).

There are no app accounts. The first time a visitor clicks "Connect brokerage",
the server registers a SnapTrade user for them and keeps that user's id and
secret in an encrypted, httpOnly cookie, so the secret never reaches page
JavaScript and no database is needed. "Disconnect" deletes the SnapTrade user,
which also frees one of the free plan's 5 connection slots.
"""
import base64
import hashlib
import json
import os
import uuid
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse

from cryptography.fernet import Fernet, InvalidToken
from flask import Blueprint, jsonify, request

broker_routes = Blueprint("broker_routes", __name__)

COOKIE_NAME = "pa_broker"
COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30


def snaptrade_configured():
    return bool(os.getenv("SNAPTRADE_CLIENT_ID") and os.getenv("SNAPTRADE_CONSUMER_KEY") and os.getenv("SESSION_SECRET"))


def snaptrade_client():
    # Imported here so the rest of the API still starts if the SDK is missing.
    from snaptrade_client import SnapTrade, SnapTradeAuth

    return SnapTrade(
        auth=SnapTradeAuth.commercial_api_key(
            client_id=os.environ["SNAPTRADE_CLIENT_ID"],
            consumer_key=os.environ["SNAPTRADE_CONSUMER_KEY"],
        )
    )


def cookie_cipher():
    key = hashlib.sha256(os.environ["SESSION_SECRET"].encode()).digest()
    return Fernet(base64.urlsafe_b64encode(key))


def read_broker_cookie():
    """Return {"user_id", "user_secret"} from the visitor's cookie, or None."""
    token = request.cookies.get(COOKIE_NAME)
    if not token:
        return None
    try:
        return json.loads(cookie_cipher().decrypt(token.encode()))
    except (InvalidToken, ValueError):
        return None


def set_broker_cookie(response, credentials):
    response.set_cookie(
        COOKIE_NAME,
        cookie_cipher().encrypt(json.dumps(credentials).encode()).decode(),
        max_age=COOKIE_MAX_AGE_SECONDS,
        httponly=True,
        secure=request.is_secure,
        samesite="Lax",
    )


def snaptrade_error_message(error):
    """Pull SnapTrade's own explanation out of an ApiException body."""
    body = getattr(getattr(error, "api_response", None), "body", None)
    if isinstance(body, dict):
        return body.get("detail") or body.get("message") or str(body)
    return str(getattr(error, "reason", None) or error)


def not_configured():
    return jsonify(error="Brokerage sync isn't set up on this server."), 503


@broker_routes.get("/status")
def status():
    credentials = read_broker_cookie() if snaptrade_configured() else None
    # The SnapTrade user id (not the secret) lets the owner match this browser to a
    # row in the SnapTrade dashboard, e.g. to clean up leftover users.
    return jsonify(
        available=snaptrade_configured(),
        registered=credentials is not None,
        user_id=credentials["user_id"] if credentials else None,
    )


def return_origin():
    """Where SnapTrade should send the visitor back to.

    The page's own origin when it is this host or a local dev server (the Vite
    proxy on :5173 forwards to :5050, so host_url alone points at the API port),
    otherwise this host.
    """
    origin = (request.headers.get("Origin") or "").rstrip("/")
    host = urlparse(origin).hostname
    if origin and (urlparse(origin).netloc == request.host or host in ("localhost", "127.0.0.1")):
        return origin
    return request.host_url.rstrip("/")


@broker_routes.post("/connect")
def connect():
    """Return a SnapTrade Connection Portal URL; the portal sends the visitor back to /app."""
    if not snaptrade_configured():
        return not_configured()
    from snaptrade_client import ApiException

    client = snaptrade_client()
    credentials = read_broker_cookie()
    try:
        if credentials is None:
            user_id = f"pa-{uuid.uuid4()}"
            registered = client.authentication.register_snap_trade_user(user_id=user_id)
            credentials = {"user_id": user_id, "user_secret": registered.body["userSecret"]}
        login = client.authentication.login_snap_trade_user(
            user_id=credentials["user_id"],
            user_secret=credentials["user_secret"],
            custom_redirect=f"{return_origin()}/app?broker=connected",
            immediate_redirect=True,
            connection_type="read",
        )
    except ApiException as error:
        return jsonify(error=f"SnapTrade: {snaptrade_error_message(error)}"), 502
    response = jsonify(url=login.body["redirectURI"])
    set_broker_cookie(response, credentials)
    return response


def describe_position(position, account_label, institution, account_id):
    """One row for the holdings table; options carry their contract terms."""
    instrument = position.get("instrument") or {}
    kind = instrument.get("kind")
    row = {
        "symbol": instrument["symbol"],
        "kind": kind,
        "description": instrument.get("description"),
        "shares": float(position.get("units") or 0),
        "average_cost": float(position["cost_basis"]) if position.get("cost_basis") else None,
        "broker_price": float(position["price"]) if position.get("price") else None,
        "account": account_label,
        "account_id": account_id,
        "institution": institution,
        "multiplier": 1,
    }
    if kind == "option":
        underlying = (instrument.get("underlying") or {}).get("symbol")
        occ = instrument["symbol"].replace(" ", "")
        row.update(
            {
                "occ_symbol": occ,
                "underlying": underlying or occ[:-15],
                "option_type": str(instrument.get("option_type") or ("CALL" if occ[-9] == "C" else "PUT")).upper(),
                "strike": float(instrument["strike_price"]) if instrument.get("strike_price") else int(occ[-8:]) / 1000,
                "expiration": str(instrument.get("expiration_date") or ""),
                # Option prices are quoted per share; one contract covers `multiplier` shares (usually 100).
                "multiplier": float(instrument.get("multiplier") or 100),
            }
        )
    return row


@broker_routes.get("/holdings")
def holdings():
    """Every position in every connected brokerage account, normalised for the table."""
    if not snaptrade_configured():
        return not_configured()
    credentials = read_broker_cookie()
    if credentials is None:
        return jsonify(connections=[], accounts=[], positions=[])
    from snaptrade_client import ApiException

    user = {"user_id": credentials["user_id"], "user_secret": credentials["user_secret"]}

    # Each SnapTrade call is a network round trip, so independent calls run side by
    # side: the connection list with the account list, then every account's positions
    # and balances at once. Done one after another, a refresh with several accounts
    # took 2 + 2 x accounts round trips before anything could show.
    def call(method, **kwargs):
        client = snaptrade_client()  # one client per thread
        group, name = method.split(".")
        return getattr(getattr(client, group), name)(**user, **kwargs).body

    try:
        with ThreadPoolExecutor(max_workers=12) as pool:
            authorizations_job = pool.submit(call, "connections.list_brokerage_authorizations")
            accounts_job = pool.submit(call, "account_information.list_all_user_accounts")
            accounts = (accounts_job.result() or {}).get("results", [])
            investment_accounts = [account for account in accounts if account.get("kind") == "investment"]
            position_jobs = [
                pool.submit(call, "account_information.get_all_account_positions", account_id=account["id"])
                for account in investment_accounts
            ]
            balance_jobs = [
                pool.submit(call, "account_information.get_user_account_balance", account_id=account["id"])
                for account in investment_accounts
            ]

            # A visitor can connect several brokerages; each connection has its own name.
            connections = []
            for connection in authorizations_job.result() or []:
                brokerage = connection.get("brokerage") or {}
                connections.append(
                    {
                        "id": str(connection["id"]),
                        "institution": brokerage.get("display_name") or brokerage.get("name") or connection.get("name") or "Brokerage",
                        "disabled": bool(connection.get("disabled")),
                    }
                )
            institution_by_connection = {connection["id"]: connection["institution"] for connection in connections}

            positions = []
            account_rows = []
            for account, position_job, balance_job in zip(investment_accounts, position_jobs, balance_jobs):
                institution = institution_by_connection.get(str(account.get("connection_id"))) or account.get("institution_name") or "Brokerage"
                label = account.get("display_name") or account.get("name") or institution
                account_row = {
                    "id": str(account["id"]),
                    "name": label,
                    "type": account.get("raw_type"),
                    "number": account.get("masked_account_number"),  # already masked by SnapTrade, e.g. ****1234
                    "institution": institution,
                    "connection_id": str(account.get("connection_id")),
                    "positions": 0,
                }
                account_rows.append(account_row)
                position_body = position_job.result() or {}
                # When SnapTrade last fetched this account's positions from the brokerage.
                as_of = (position_body.get("data_freshness") or {}).get("as_of")
                account_row["as_of"] = as_of.isoformat() if hasattr(as_of, "isoformat") else (str(as_of) if as_of else None)
                for position in position_body.get("results", []):
                    instrument = position.get("instrument") or {}
                    if instrument.get("kind") == "cash" or not instrument.get("symbol"):
                        continue
                    positions.append(describe_position(position, label, institution, account_row["id"]))
                    account_row["positions"] += 1
                # Uninvested cash isn't a position; it comes from the balances call, one row
                # per currency. Counted as a "Cash" line worth $1 per dollar so totals match
                # the brokerage. Only US dollars: other currencies would need conversion.
                cash = 0.0
                for balance in balance_job.result() or []:
                    currency = ((balance.get("currency") or {}).get("code") or "USD").upper()
                    if currency == "USD" and balance.get("cash") is not None:
                        cash += float(balance["cash"])
                account_row["cash"] = round(cash, 2)
                if abs(cash) >= 0.005:
                    positions.append(
                        {
                            "symbol": "Cash",
                            "kind": "cash",
                            "description": "Uninvested cash (USD)",
                            "shares": round(cash, 2),
                            "average_cost": 1.0,
                            "broker_price": 1.0,
                            "account": label,
                            "account_id": account_row["id"],
                            "institution": institution,
                            "multiplier": 1,
                        }
                    )
    except ApiException as error:
        return jsonify(error=f"SnapTrade: {snaptrade_error_message(error)}"), 502
    for connection in connections:
        connection["accounts"] = sum(1 for account in account_rows if account["connection_id"] == connection["id"])
    fetched_at = datetime.now(timezone.utc).isoformat()
    return jsonify(connections=connections, accounts=account_rows, positions=positions, fetched_at=fetched_at)


@broker_routes.post("/connections/<connection_id>/remove")
def remove_connection(connection_id):
    """Remove one brokerage connection and keep the others."""
    if not snaptrade_configured():
        return not_configured()
    credentials = read_broker_cookie()
    if credentials is None:
        return jsonify(error="No brokerage is connected."), 400
    from snaptrade_client import ApiException

    try:
        snaptrade_client().connections.delete_connection(
            connection_id=connection_id, user_id=credentials["user_id"], user_secret=credentials["user_secret"]
        )
    except ApiException as error:
        return jsonify(error=f"SnapTrade: {snaptrade_error_message(error)}"), 502
    return jsonify(ok=True)


@broker_routes.post("/disconnect")
def disconnect():
    """Delete the visitor's SnapTrade user (and its connections) and forget the cookie."""
    credentials = read_broker_cookie() if snaptrade_configured() else None
    if credentials is not None:
        from snaptrade_client import ApiException

        try:
            snaptrade_client().authentication.delete_snap_trade_user(user_id=credentials["user_id"])
        except ApiException as error:
            return jsonify(error=f"SnapTrade: {snaptrade_error_message(error)}"), 502
    response = jsonify(ok=True)
    response.delete_cookie(COOKIE_NAME)
    return response
