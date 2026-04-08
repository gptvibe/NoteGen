import { NextResponse } from "next/server";

import { getAuthSession } from "@/lib/auth/session";
import { createUploadedDocument } from "@/lib/documents/service";

export async function POST(request: Request) {
  try {
    const session = await getAuthSession();

    if (!session) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const title = formData.get("title");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "A PDF or DOCX file is required." },
        { status: 400 },
      );
    }

    const result = await createUploadedDocument({
      session,
      filename: file.name,
      mimeType: file.type || "application/octet-stream",
      bytes: Buffer.from(await file.arrayBuffer()),
      title: typeof title === "string" ? title : undefined,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to upload the document.";

    return NextResponse.json(
      {
        error: message,
      },
      { status: 400 },
    );
  }
}
