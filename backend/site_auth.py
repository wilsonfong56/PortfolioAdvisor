"""Optional password for the whole site.

When SITE_PASSWORD is set, every /api route except the ones below answers 401
until the visitor signs in. The sign-in cookie is an HMAC of the password, so
changing SITE_PASSWORD signs everyone out. With SITE_PASSWORD unset (local
development) nothing is gated.
"""
import hashlib
import hmac
import os
import time

from flask import Blueprint, jsonify, request

COOKIE_NAME = "pa_site"
COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30
OPEN_PATHS = {"/api/auth/status", "/api/auth/login", "/api/auth/logout"}

auth_routes = Blueprint("auth", __name__)


def password_required():
    return bool(os.getenv("SITE_PASSWORD"))


def _expected_token():
    secret = os.getenv("SESSION_SECRET") or os.environ["SITE_PASSWORD"]
    password_hash = hashlib.sha256(os.environ["SITE_PASSWORD"].encode()).hexdigest()
    return hmac.new(secret.encode(), f"site:{password_hash}".encode(), hashlib.sha256).hexdigest()


def signed_in():
    if not password_required():
        return True
    token = request.cookies.get(COOKIE_NAME, "")
    return hmac.compare_digest(token, _expected_token())


def require_sign_in():
    """Flask before_request hook: refuse /api calls until the visitor signs in."""
    if request.path.startswith("/api/") and request.path not in OPEN_PATHS and not signed_in():
        return jsonify(error="Sign in to MarketMentor.", auth="required"), 401
    return None


@auth_routes.get("/status")
def status():
    return jsonify(required=password_required(), signed_in=signed_in())


@auth_routes.post("/login")
def login():
    if not password_required():
        return jsonify(signed_in=True)
    password = str((request.get_json(silent=True) or {}).get("password", ""))
    if not hmac.compare_digest(password.encode(), os.environ["SITE_PASSWORD"].encode()):
        time.sleep(1)  # slows down guessing; there is no shared store for a real rate limit
        return jsonify(error="That password isn't right."), 401
    response = jsonify(signed_in=True)
    response.set_cookie(
        COOKIE_NAME,
        _expected_token(),
        max_age=COOKIE_MAX_AGE_SECONDS,
        httponly=True,
        secure=request.is_secure,
        samesite="Lax",
    )
    return response


@auth_routes.post("/logout")
def logout():
    response = jsonify(signed_in=False)
    response.delete_cookie(COOKIE_NAME)
    return response
