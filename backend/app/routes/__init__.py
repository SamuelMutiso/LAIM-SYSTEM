from flask import Blueprint

api = Blueprint("api", __name__, url_prefix="/api")

from . import accounts, auth, calendar, people, giving, church, exports, departments, reports
