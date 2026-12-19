from fastapi import FastAPI

app = FastAPI(title="ReBuild API")


@app.get("/")
def home():
    return {"message": "Welcome to ReBuild - Don't Demolish. Reimagine."}