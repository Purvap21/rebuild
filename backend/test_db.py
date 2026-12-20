import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()
uri = os.getenv("MONGODB_URI")

if not uri:
    print("MONGODB_URI was not found in .env")
else:
    client = MongoClient(uri, serverSelectionTimeoutMS=5000)
    try:
        client.admin.command("ping")
        print("Connected to MongoDB Atlas!")
    except Exception as e:
        print("Connection failed:", e)