const cloudinary = require("../config/cloudinary");
const prisma = require("../config/db");

const uploadBufferToCloudinary = (buffer, folder, resourceType = "auto") => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
};

// POST /api/documents
const uploadDocument = async (req, res) => {
  try {
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Document title is required" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "File (PDF or Image) is required" });
    }

    const isPdf = req.file.mimetype === "application/pdf";
    const fileType = isPdf ? "PDF" : "IMAGE";

    const cloudResult = await uploadBufferToCloudinary(
      req.file.buffer,
      `doc-locker/${req.userId}`,
      "auto"
    );

    const document = await prisma.document.create({
      data: {
        title: title.trim(),
        fileUrl: cloudResult.secure_url,
        publicId: cloudResult.public_id,
        fileType,
        userId: req.userId,
      },
    });

    return res.status(201).json({
      message: "Document uploaded successfully",
      document,
    });
  } catch (error) {
    console.error("Upload Error:", error);
    return res.status(500).json({ message: "Failed to upload document" });
  }
};

// GET /api/documents?type=ALL|PDF|IMAGE&search=keyword
const getDocuments = async (req, res) => {
  try {
    const { type, search } = req.query;

    const whereClause = {
      userId: req.userId,
    };

    if (type && (type === "PDF" || type === "IMAGE")) {
      whereClause.fileType = type;
    }

    if (search && String(search).trim()) {
      whereClause.title = {
        contains: String(search).trim(),
        mode: "insensitive",
      };
    }

    const documents = await prisma.document.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({ documents });
  } catch (error) {
    console.error("Get Documents Error:", error);
    return res.status(500).json({ message: "Failed to fetch documents" });
  }
};

// DELETE /api/documents/:id
const deleteDocument = async (req, res) => {
  try {
    const { id } = req.params;

    const doc = await prisma.document.findFirst({
      where: {
        id,
        userId: req.userId,
      },
    });

    if (!doc) {
      return res.status(404).json({ message: "Document not found" });
    }

    const resourceType = doc.fileType === "PDF" ? "raw" : "image";
    await cloudinary.uploader.destroy(doc.publicId, {
      resource_type: resourceType,
    });

    await prisma.document.delete({
      where: { id: doc.id },
    });

    return res.status(200).json({ message: "Document deleted successfully" });
  } catch (error) {
    console.error("Delete Document Error:", error);
    return res.status(500).json({ message: "Failed to delete document" });
  }
};

// PATCH /api/documents/:id
const updateDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const { title } = req.body;

    const existingDoc = await prisma.document.findFirst({
      where: {
        id,
        userId: req.userId,
      },
    });

    if (!existingDoc) {
      return res.status(404).json({ message: "Document not found" });
    }

    const updatedData = {};

    if (typeof title === "string" && title.trim()) {
      updatedData.title = title.trim();
    }

    // പുതിയ ഫയൽ കൂടി അയച്ചിട്ടുണ്ടെങ്കിൽ പഴയത് Cloudinary-യിൽ നിന്ന് മാറ്റി പുതിയത് അപ്‌ലോഡ് ചെയ്യാം
    if (req.file) {
      const oldResourceType = existingDoc.fileType === "PDF" ? "raw" : "image";
      await cloudinary.uploader.destroy(existingDoc.publicId, {
        resource_type: oldResourceType,
      });

      const isPdf = req.file.mimetype === "application/pdf";
      const newFileType = isPdf ? "PDF" : "IMAGE";
      const newResourceType = isPdf ? "raw" : "image";

      const cloudResult = await uploadBufferToCloudinary(
        req.file.buffer,
        `doc-locker/${req.userId}`,
        newResourceType
      );

      updatedData.fileUrl = cloudResult.secure_url;
      updatedData.publicId = cloudResult.public_id;
      updatedData.fileType = newFileType;
    }

    if (Object.keys(updatedData).length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    const updatedDocument = await prisma.document.update({
      where: { id: existingDoc.id },
      data: updatedData,
    });

    return res.status(200).json({
      message: "Document updated successfully",
      document: updatedDocument,
    });
  } catch (error) {
    console.error("Update Document Error:", error);
    return res.status(500).json({ message: "Failed to update document" });
  }
};

module.exports = { uploadDocument, getDocuments, deleteDocument, updateDocument };