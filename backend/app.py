"""Flask API for PortfolioAdvisor. Every route lives under /api.

Locally: `python -m backend.app` (port 5050; the Vite dev server proxies /api here).
On Vercel: api/index.py imports `app` and Vercel runs it as one Python function.
"""
import os

from flask import Flask, jsonify
from werkzeug.middleware.proxy_fix import ProxyFix

from .broker import broker_routes, snaptrade_configured
from .chat import chat_routes, chat_configured
from .market import finnhub_configured, market_routes
from .setups import setups_routes
from .site_auth import auth_routes, require_sign_in


def create_app():
    app = Flask(__name__)
    # Vercel terminates HTTPS at its proxy; trust its X-Forwarded-Proto/Host so
    # request.host_url is https and the brokerage cookie gets the Secure flag.
    app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_host=1)
    app.before_request(require_sign_in)

    @app.after_request
    def no_store(response):
        # API answers carry personal data (holdings, balances); never let a browser
        # or shared cache keep them.
        response.headers.setdefault("Cache-Control", "no-store")
        return response
    app.register_blueprint(auth_routes, url_prefix="/api/auth")
    app.register_blueprint(market_routes, url_prefix="/api")
    app.register_blueprint(broker_routes, url_prefix="/api/broker")
    app.register_blueprint(chat_routes, url_prefix="/api")
    app.register_blueprint(setups_routes, url_prefix="/api")

    @app.get("/api/health")
    def health():
        # Says which integrations have keys, so a broken deploy is obvious at a glance.
        return jsonify(
            ok=True,
            market_data=finnhub_configured(),
            broker_sync=snaptrade_configured(),
            chat=chat_configured(),
        )

    @app.errorhandler(404)
    def not_found(_error):
        return jsonify(error="Not found"), 404

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True, port=int(os.getenv("PORT", "5050")))
