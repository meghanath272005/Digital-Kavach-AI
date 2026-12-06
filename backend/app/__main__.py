import logging

import uvicorn

from . import config


def main():
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    uvicorn.run("backend.app.main:app", host=config.HOST, port=config.PORT,
                access_log=False, proxy_headers=False)


if __name__ == "__main__":
    main()
