import os
import secrets

from dotenv import load_dotenv

load_dotenv()
APP_NAME = os.getenv("APP_NAME", "Signal Clone")
ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:3011").rstrip("/")
PRODUCTION = os.getenv("ENVIRONMENT") == "production"
SECRET = os.getenv("SECRET_KEY") or secrets.token_hex(32)
if PRODUCTION and (
    len(os.getenv("SECRET_KEY", "")) < 32 or not ORIGIN.startswith("https://")
):
    raise RuntimeError("Set a strong SECRET_KEY and HTTPS FRONTEND_ORIGIN.")
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./signal_clone.db")
ACCESS_SECONDS = 60 * int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "15"))
SESSION_SECONDS = 86400 * int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7"))
OTP = os.getenv("MOCK_OTP", "123456")
OTP_IP_LIMIT = int(os.getenv("OTP_IP_LIMIT", "12"))
if not OTP.isascii() or not OTP.isdigit() or len(OTP) != 6:
    raise RuntimeError("MOCK_OTP must contain six digits.")
