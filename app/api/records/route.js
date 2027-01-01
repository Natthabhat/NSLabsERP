import { readRecords, deleteRecord } from "../../../lib/data.mjs";
import { checkOrigin, AppError } from "../../../lib/security.mjs";
import { json, failure } from "../../../lib/http.mjs";
export const dynamic = "force-dynamic";
export async function GET(request) {
  try {
    const p = new URL(request.url).searchParams;
    return json(
      await readRecords(
        Number(p.get("tab")),
        Number(p.get("page") || 0),
        p.get("query") || "",
        {sort:p.has("sort")?Number(p.get("sort")):null,direction:p.get("direction")||"desc",filters:JSON.parse(p.get("filters")||"{}")},
      ),
    );
  } catch (e) {
    return failure(e);
  }
}

export async function DELETE(request) {
  try {
    checkOrigin(request);
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      throw new AppError("Use a JSON request.", 415);
    const body = await request.text();
    if (body.length > 5000) throw new AppError("Request is too large.", 413);
    return json(await deleteRecord(JSON.parse(body)));
  } catch (e) {
    return failure(e);
  }
}
