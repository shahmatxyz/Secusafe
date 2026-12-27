import os

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"

from backend.api_handler import ApiHandler


class handler(ApiHandler):
    route = "/api/layout"
