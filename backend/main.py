from datetime import datetime
import os
from pathlib import Path
from typing import Optional
import uuid

from bson import ObjectId
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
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

# Always store uploads in backend/uploads/ regardless of which folder uvicorn starts from
BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Serve saved images at /uploads/<filename>
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png"}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB in bytes


class Project(BaseModel):
    name: str
    building_type: str
    location: str
    condition: str
    size_sqm: Optional[float] = Field(default=None, gt=0)
    year_built: Optional[int] = Field(default=None, ge=1000, le=datetime.now().year)
    notes: Optional[str] = None


@app.get("/")
def home():
    return {"message": "Welcome to ReBuild - Don't Demolish. Reimagine."}


@app.post("/projects")
def create_project(project: Project):
    result = projects.insert_one(project.model_dump())
    return {"id": str(result.inserted_id), "message": "Project saved"}


@app.post("/projects/{project_id}/photo")
async def upload_project_photo(project_id: str, file: UploadFile = File(...)):
    # Make sure the project_id is a valid MongoDB ObjectId before querying
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID.")

    existing = projects.find_one({"_id": ObjectId(project_id)})
    if not existing:
        raise HTTPException(status_code=404, detail="Project not found.")

    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS or file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only JPG and PNG images are allowed.",
        )

    # Read at most 5 MB + 1 byte so huge uploads don't fill up memory
    contents = await file.read(MAX_FILE_SIZE + 1)
    if len(contents) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="Image must be 5 MB or smaller.")

    # Check the first few bytes (magic bytes) so renamed non-image files are rejected
    is_jpeg = contents.startswith(b"\xff\xd8\xff")
    is_png = contents.startswith(b"\x89PNG\r\n\x1a\n")
    if (ext in {".jpg", ".jpeg"} and not is_jpeg) or (ext == ".png" and not is_png):
        raise HTTPException(
            status_code=400,
            detail="File content does not match a valid JPG or PNG image.",
        )

    # Use a random filename so two uploads with the same name never overwrite each other
    filename = f"{uuid.uuid4().hex}{ext}"
    (UPLOAD_DIR / filename).write_bytes(contents)

    projects.update_one(
        {"_id": ObjectId(project_id)},
        {"$set": {"photo_filename": filename}},
    )

    return {
        "message": "Photo uploaded",
        "photo_filename": filename,
        "photo_url": f"/uploads/{filename}",
    }


@app.get("/projects")
def list_projects():
    items = []
    for doc in projects.find():
        doc["_id"] = str(doc["_id"])
        items.append(doc)
    return items 