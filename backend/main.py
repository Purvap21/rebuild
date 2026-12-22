import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pymongo import MongoClient

load_dotenv()

client = MongoClient(os.getenv("MONGODB_URI"))
db = client["rebuild"]
projects = db["projects"]

app = FastAPI(title="ReBuild API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class Project(BaseModel):
    name: str
    building_type: str
    location: str
    condition: str


@app.get("/")
def home():
    return {"message": "Welcome to ReBuild - Don't Demolish. Reimagine."}


@app.post("/projects")
def create_project(project: Project):
    result = projects.insert_one(project.model_dump())
    return {"id": str(result.inserted_id), "message": "Project saved"}


@app.get("/projects")
def list_projects():
    items = []
    for doc in projects.find():
        doc["_id"] = str(doc["_id"])
        items.append(doc)
    return items 