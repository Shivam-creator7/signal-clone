from railway_sdk import define_railway, github, project, service, volume

PARTIAL = "api"


@define_railway
def main(ctx=None):
    data = volume("api-volume", region="sfo", sizeMB=500)
    api = service(
        "api",
        source=github("Shivam-creator7/signal-clone", branch="main"),
        build={"builder": "DOCKERFILE", "dockerfilePath": "Dockerfile"},
        healthcheck="/health",
        healthcheckTimeout=120,
        # Keep SQLite on the existing disk with one WebSocket process.
        volumeMounts={"/data": data},
        replicas={"sfo": 1},
    )
    return project("signal-clone", variables={"managed": False}, resources=[api, data])
