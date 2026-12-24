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
    return jsonify(available=snaptrade_configured(), registered=credentials is not None)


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
            custom_redirect=f"{request.host_url.rstrip('/')}/app?broker=connected",
            immediate_redirect=True,
            connection_type="read",
        )
    except ApiException as error:
        return jsonify(error=f"SnapTrade: {snaptrade_error_message(error)}"), 502
    response = jsonify(url=login.body["redirectURI"])
    set_broker_cookie(response, credentials)
    return response


@broker_routes.get("/holdings")
def holdings():
    """Every position in every connected investment account, normalised for the table."""
    if not snaptrade_configured():
        return not_configured()
    credentials = read_broker_cookie()
    if credentials is None:
        return jsonify(accounts=[], positions=[])
    from snaptrade_client import ApiException

    client = snaptrade_client()
    user = {"user_id": credentials["user_id"], "user_secret": credentials["user_secret"]}
    try:
        accounts = client.account_information.list_all_user_accounts(**user).body.get("results", [])
        investment_accounts = [account for account in accounts if account.get("kind") == "investment"]
        positions = []
        for account in investment_accounts:
            result = client.account_information.get_all_account_positions(account_id=account["id"], **user)
            for position in result.body.get("results", []):
                instrument = position.get("instrument") or {}
                if instrument.get("kind") == "cash" or not instrument.get("symbol"):
                    continue
                positions.append(
                    {
                        "symbol": instrument["symbol"],
                        "kind": instrument.get("kind"),
                        "description": instrument.get("description"),
                        "shares": float(position.get("units") or 0),
                        "average_cost": float(position["cost_basis"]) if position.get("cost_basis") else None,
                        "broker_price": float(position["price"]) if position.get("price") else None,
                        "account": account.get("name") or account.get("institution_name"),
                        "institution": account.get("institution_name"),
                    }
                )
    except ApiException as error:
        return jsonify(error=f"SnapTrade: {snaptrade_error_message(error)}"), 502
    return jsonify(
        accounts=[
            {"id": account["id"], "name": account.get("name"), "institution": account.get("institution_name")}
            for account in investment_accounts
        ],
        positions=positions,
    )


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
