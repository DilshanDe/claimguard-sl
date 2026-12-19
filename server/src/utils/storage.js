const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cloudinary = require("cloudinary").v2;

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads");

const cloudinaryEnabled = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

let configured = false;
const ensureCloudinary = () => {
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    configured = true;
  }
};

const safeName = (name) =>
  name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "file";

/**
 * Stores an uploaded file (from multer memoryStorage).
 * Cloudinary when configured, otherwise server/uploads (served at /uploads).
 */
const uploadFile = (file) => {
  if (cloudinaryEnabled()) {
    ensureCloudinary();
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: "claimguard", resource_type: "auto" },
        (err, result) => {
          if (err) return reject(err);
          resolve({ url: result.secure_url, publicId: `cld:${result.resource_type}:${result.public_id}` });
        }
      );
      stream.end(file.buffer);
    });
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const fileName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safeName(file.originalname)}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, fileName), file.buffer);
  const base = process.env.SERVER_URL || `http://localhost:${process.env.PORT || 5000}`;
  return Promise.resolve({ url: `${base}/uploads/${fileName}`, publicId: `local:${fileName}` });
};

const deleteFile = async (publicId) => {
  if (!publicId) return;
  try {
    if (publicId.startsWith("cld:") && cloudinaryEnabled()) {
      ensureCloudinary();
      const [, resourceType, ...rest] = publicId.split(":");
      await cloudinary.uploader.destroy(rest.join(":"), { resource_type: resourceType });
    } else if (publicId.startsWith("local:")) {
      const file = path.join(UPLOAD_DIR, path.basename(publicId.slice(6)));
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
  } catch (err) {
    console.error("[storage] delete failed:", err.message);
  }
};

module.exports = { uploadFile, deleteFile, UPLOAD_DIR, cloudinaryEnabled };
