import asyncio
import os
from pathlib import Path
from tempfile import TemporaryDirectory

import uvicorn

if __name__ == "__main__":
    with TemporaryDirectory() as directory:
        os.environ.update(
            DATABASE_URL="sqlite:///" + (Path(directory) / "browser.db").as_posix(),
            ENVIRONMENT="development",
            FRONTEND_ORIGIN="http://localhost:3011",
            MOCK_OTP="123456",
            OTP_IP_LIMIT="100",
        )
        from app.seed.seed_data import seed

        seed()
        # Windows Proactor can raise WinError 10054 during abrupt offline tests.
        config = uvicorn.Config(
            "app.main:app",
            host="127.0.0.1",
            port=8011,
            log_level="warning",
            access_log=False,
        )
        asyncio.run(
            uvicorn.Server(config).serve(), loop_factory=asyncio.SelectorEventLoop
        )
