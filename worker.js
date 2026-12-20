const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: CORS_HEADERS
  });
}

export default {
  async fetch(request, env) {
    // 1. الرد على طلبات CORS Preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: CORS_HEADERS
      });
    }

    // 2. السماح فقط بـ POST للتحقق
    if (request.method !== "POST") {
      return jsonResponse({ ok: false, valid: false, reason: "Method not allowed" }, 405);
    }

    try {
      const body = await request.json().catch(() => ({}));
      const code = String(body?.code || "").trim();
      const mac = String(body?.mac || "").trim().toLowerCase();

      if (!code) {
        return jsonResponse({ ok: false, valid: false, reason: "يرجى إدخال كود التفعيل." }, 400);
      }

      if (!env.CODES_JSON) {
        return jsonResponse({ ok: false, valid: false, reason: "CODES_JSON غير مضبوط على الخادم." }, 500);
      }

      let codesMap;
      try {
        codesMap = JSON.parse(env.CODES_JSON);
      } catch {
        return jsonResponse({ ok: false, valid: false, reason: "صيغة CODES_JSON غير صالحة." }, 500);
      }

      // البحث عن الكود (مطابقة مباشرة أو بدون حساسية لحالة الأحرف)
      let entry = codesMap[code];
      if (!entry) {
        const foundKey = Object.keys(codesMap).find(
          (k) => String(k).trim().toLowerCase() === code.toLowerCase()
        );
        if (foundKey) entry = codesMap[foundKey];
      }

      if (!entry) {
        return jsonResponse({ ok: false, valid: false, reason: "كود التفعيل غير صحيح." }, 401);
      }

      if (entry.active === false) {
        return jsonResponse({ ok: false, valid: false, reason: "كود التفعيل معطّل." }, 403);
      }

      if (entry.expires) {
        const expTime = new Date(entry.expires).getTime();
        if (!Number.isNaN(expTime) && Date.now() > expTime) {
          return jsonResponse({ ok: false, valid: false, reason: "انتهت صلاحية كود التفعيل." }, 403);
        }
      }

      // فحص اختياري لربط الماك إذا كان محدداً داخل الكود
      if (entry.mac) {
        const expectedMac = String(entry.mac).trim().toLowerCase();
        if (mac && mac !== expectedMac) {
          return jsonResponse({ ok: false, valid: false, reason: "هذا الكود مرتبط بجهاز آخر." }, 403);
        }
      }

      return jsonResponse({
        ok: true,
        valid: true,
        entry
      }, 200);
    } catch {
      return jsonResponse({ ok: false, valid: false, reason: "حدث خطأ غير متوقع في الخادم." }, 500);
    }
  }
};
