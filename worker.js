export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*", // أو ضع رابط GitHub Pages الخاص بك لزيادة الأمان
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return Response.json({ ok: false, reason: "Method not allowed" }, { status: 405, headers: corsHeaders });
    }

    try {
      const body = await request.json();
      const rawCode = String(body?.code || "");
      const mac = String(body?.mac || "").trim().toLowerCase();

      const code = rawCode
        .trim()
        .replace(/^["'`“”‘’]+|["'`“”‘’]+$/g, "")
        .trim()
        .toUpperCase();

      if (!code) {
        return Response.json({ ok: false, reason: "أدخل كود التفعيل أولاً." }, { status: 400, headers: corsHeaders });
      }

      // قراءة قاعدة الأكواد من متغير بيئة سرّي (JSON)
      const codesMap = JSON.parse(env.CODES_JSON || "{}");
      const entry = codesMap[code];

      if (!entry) {
        return Response.json({ ok: false, reason: "كود التفعيل غير صحيح." }, { status: 404, headers: corsHeaders });
      }

      if (entry.active === false) {
        return Response.json({ ok: false, reason: "كود التفعيل معطّل." }, { status: 403, headers: corsHeaders });
      }

      if (entry.expires) {
        const exp = new Date(entry.expires);
        if (!Number.isNaN(exp.getTime()) && Date.now() > exp.getTime()) {
          return Response.json({ ok: false, reason: "انتهت صلاحية كود التفعيل." }, { status: 403, headers: corsHeaders });
        }
      }

      // ربط اختياري بعنوان MAC إذا كان محدداً في السجل
      if (entry.mac && mac && entry.mac.toLowerCase() !== mac) {
        return Response.json({ ok: false, reason: "هذا الكود مرتبط بجهاز آخر." }, { status: 403, headers: corsHeaders });
      }

      return Response.json({
        ok: true,
        code,
        expires: entry.expires || null,
        host: entry.host || "",
        username: entry.username || "",
        password: entry.password || ""
      }, { headers: corsHeaders });
    } catch (_) {
      return Response.json({ ok: false, reason: "خطأ في معالجة الطلب." }, { status: 500, headers: corsHeaders });
    }
  }
};
