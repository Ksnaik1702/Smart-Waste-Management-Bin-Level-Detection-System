"""
Step 6 & 9 — AWS IoT Core + DynamoDB + Lambda Route Alert Handler
Triggered by AWS IoT Rule on topic: smartbin/+/data
"""

import json
import os
import time

try:
    import boto3
    dynamodb = boto3.resource("dynamodb")
    sns = boto3.client("sns")
except ImportError:
    boto3 = None
    dynamodb = None
    sns = None

TABLE_NAME = os.environ.get("BINS_TABLE", "SmartWasteBins")
SNS_TOPIC_ARN = os.environ.get("ALERT_SNS_ARN", "")
ALERT_THRESHOLD = 80.0


def lambda_handler(event, context):
    """Persist bin telemetry in DynamoDB and trigger SNS route alert if > 80%."""
    bin_id = event.get("bin_id", "unknown")
    level = float(event.get("level", 0.0))
    temp = float(event.get("temp", 0.0))
    hum = float(event.get("hum", 0.0))
    lat = float(event.get("lat", 0.0))
    lon = float(event.get("lon", 0.0))

    item = {
        "bin_id": bin_id,
        "timestamp": int(time.time()),
        "level": str(round(level, 1)),
        "temp": str(round(temp, 1)),
        "hum": str(round(hum, 1)),
        "lat": str(lat),
        "lon": str(lon),
        "status": "FULL" if level > ALERT_THRESHOLD else ("HALF" if level >= 50.0 else "OK"),
    }

    if dynamodb is not None:
        table = dynamodb.Table(TABLE_NAME)
        table.put_item(Item=item)

    alert_sent = False
    if level > ALERT_THRESHOLD and sns is not None and SNS_TOPIC_ARN:
        message = (
            f"ALERT: Bin {bin_id} is at {level:.1f}% capacity.\n"
            f"Location: https://maps.google.com/?q={lat},{lon}\n"
            f"Please schedule collection."
        )
        sns.publish(TopicArn=SNS_TOPIC_ARN, Subject=f"Bin Full Alert: {bin_id}", Message=message)
        alert_sent = True

    return {
        "statusCode": 200,
        "body": json.dumps({"bin_id": bin_id, "level": level, "alert_sent": alert_sent}),
    }
