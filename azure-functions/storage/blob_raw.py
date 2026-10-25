import json
import os
from datetime import datetime, timezone


def save_raw(provider: str, run_id: str, payload) -> str:
    """Write raw/{provider}/year=YYYY/month=MM/day=DD/{run_id}.json"""
    now = datetime.now(timezone.utc)
    path = f"raw/{provider.lower()}/year={now:%Y}/month={now:%m}/day={now:%d}/{run_id}.json"
    # PLACEHOLDER: Azure Blob Storage — set AZURE_STORAGE_CONNECTION_STRING
    conn = os.environ.get("AZURE_STORAGE_CONNECTION_STRING")
    if not conn:
        return path  # dry-run locally
    from azure.storage.blob import BlobServiceClient
    client = BlobServiceClient.from_connection_string(conn).get_blob_client("floodtrack", path)
    client.upload_blob(json.dumps(payload), overwrite=False)
    return path
