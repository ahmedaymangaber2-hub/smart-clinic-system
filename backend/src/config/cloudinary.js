const cloudinary = require('cloudinary').v2;

const isConfigured =
  Boolean(process.env.CLOUDINARY_CLOUD_NAME) &&
  Boolean(process.env.CLOUDINARY_API_KEY) &&
  Boolean(process.env.CLOUDINARY_API_SECRET);

if (isConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

async function uploadMedicalFile(file) {
  if (!file) return null;
  if (isConfigured) {
    const result = await cloudinary.uploader.upload(file.path, {
      folder: 'smart-clinic-labs',
      resource_type: 'auto',
    });
    return result.secure_url;
  }
  return `/uploads/${file.filename}`;
}

module.exports = { uploadMedicalFile, isConfigured };
