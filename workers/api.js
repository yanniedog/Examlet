// Web Crypto Helpers
async function sign(payload, secret) {
  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const encodedPayload = btoa(JSON.stringify(payload));
  const data = `${header}.${encodedPayload}`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  const encodedSignature = btoa(String.fromCharCode(...new Uint8Array(signature))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  return `${data}.${encodedSignature}`;
}

async function verify(token, secret) {
  try {
    const [header, payload, signature] = token.split(".");
    const data = `${header}.${payload}`;
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const sigBytes = new Uint8Array(atob(signature.replace(/-/g, "+").replace(/_/g, "/")).split("").map((c) => c.charCodeAt(0)));
    const isValid = await crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(data));
    if (!isValid) return null;
    return JSON.parse(atob(payload));
  } catch (e) { return null; }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    const secret = env.JWT_SECRET || "alpha-secret-key-123";

    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Credentials": "true",
    };

    if (method === "OPTIONS") return new Response(null, { headers: corsHeaders });

    const getAuthUser = async () => {
      const authHeader = request.headers.get("Authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
      const token = authHeader.split(" ")[1];
      return await verify(token, secret);
    };

    try {
      // --- AUTH ---
      if (path === "/api/auth/login" && method === "POST") {
        const { email } = await request.json();
        const loginToken = await sign({ email, exp: Math.floor(Date.now() / 1000) + 600 }, secret);
        console.log(`MAGIC LINK: ${url.origin}/api/auth/verify?token=${loginToken}`);
        return new Response(JSON.stringify({ message: "Sent" }), { headers: corsHeaders });
      }

      if (path === "/api/auth/verify" && method === "GET") {
        const token = url.searchParams.get("token");
        const payload = await verify(token, secret);
        if (!payload) throw new Error("Invalid token");
        const sessionToken = await sign({ email: payload.email }, secret);
        return Response.redirect(`${url.origin}/#token=${sessionToken}`, 302);
      }

      // --- USER ---
      if (path === "/api/user/me" && method === "GET") {
        const auth = await getAuthUser();
        if (!auth) return new Response("Unauthorized", { status: 401, headers: corsHeaders });
        let user = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(auth.email).first();
        if (!user) {
          const id = crypto.randomUUID();
          await env.DB.prepare("INSERT INTO users (id, email, display_name, karma) VALUES (?, ?, ?, ?)").bind(id, auth.email, auth.email.split('@')[0], 20).run();
          user = { id, email: auth.email, display_name: auth.email.split('@')[0], karma: 20 };
        }
        return new Response(JSON.stringify(user), { headers: corsHeaders });
      }

      // --- KARMA SYSTEM: VOTES & REVEALS ---
      if (path.startsWith("/api/questions/") && path.endsWith("/vote") && method === "POST") {
        const auth = await getAuthUser();
        if (!auth) return new Response("Unauthorized", { status: 401, headers: corsHeaders });
        const qId = path.split("/")[3];
        const { value } = await request.json(); // 1 or -1
        
        const user = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(auth.email).first();
        await env.DB.prepare("INSERT OR REPLACE INTO votes (user_id, question_id, vote) VALUES (?, ?, ?)")
          .bind(user.id, qId, value).run();
        
        // Update total upvotes on question
        await env.DB.prepare("UPDATE questions SET upvotes = (SELECT SUM(vote) FROM votes WHERE question_id = ?) WHERE id = ?")
          .bind(qId, qId).run();
        
        return new Response(JSON.stringify({ success: true }), { headers: corsHeaders });
      }

      if (path.startsWith("/api/questions/") && path.endsWith("/reveal") && method === "POST") {
        const auth = await getAuthUser();
        if (!auth) return new Response("Unauthorized", { status: 401, headers: corsHeaders });
        const qId = path.split("/")[3];
        
        const user = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(auth.email).first();
        const question = await env.DB.prepare("SELECT * FROM questions WHERE id = ?").bind(qId).first();
        
        if (question.author_id === user.id) return new Response(JSON.stringify({ success: true, message: "Author access" }), { headers: corsHeaders });
        
        const alreadyRevealed = await env.DB.prepare("SELECT * FROM reveals WHERE user_id = ? AND question_id = ?").bind(user.id, qId).first();
        if (alreadyRevealed) return new Response(JSON.stringify({ success: true }), { headers: corsHeaders });

        if (user.karma < 2) return new Response(JSON.stringify({ error: "Insufficient karma" }), { status: 403, headers: corsHeaders });

        await env.DB.prepare("INSERT INTO reveals (user_id, question_id) VALUES (?, ?)").bind(user.id, qId).run();
        await env.DB.prepare("UPDATE users SET karma = karma - 2 WHERE id = ?").bind(user.id).run();
        
        return new Response(JSON.stringify({ success: true }), { headers: corsHeaders });
      }

      // --- CRUD ---
      if (path === "/api/institutions" && method === "GET") {
        const items = (await env.DB.prepare("SELECT * FROM institutions").all()).results;
        return new Response(JSON.stringify(items), { headers: corsHeaders });
      }

      if (path === "/api/subjects" && method === "GET") {
        const instId = url.searchParams.get("institution_id");
        const items = (await env.DB.prepare("SELECT * FROM subjects WHERE institution_id = ?").bind(instId).all()).results;
        return new Response(JSON.stringify(items), { headers: corsHeaders });
      }

      if (path === "/api/questions" && method === "GET") {
        const subjId = url.searchParams.get("subject_id");
        const items = (await env.DB.prepare("SELECT id, question_title, upvotes, created_at FROM questions WHERE subject_id = ?").bind(subjId).all()).results;
        return new Response(JSON.stringify(items), { headers: corsHeaders });
      }

      if (path === "/api/questions" && method === "POST") {
        const auth = await getAuthUser();
        if (!auth) return new Response("Unauthorized", { status: 401, headers: corsHeaders });
        const user = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(auth.email).first();
        const data = await request.json();
        const id = crypto.randomUUID();
        await env.DB.prepare("INSERT INTO questions (id, subject_id, author_id, question_title, question_text, options, explanation) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .bind(id, data.subject_id, user.id, data.title, data.text, JSON.stringify(data.options), data.explanation).run();
        await env.DB.prepare("UPDATE users SET karma = karma + 5 WHERE id = ?").bind(user.id).run();
        return new Response(JSON.stringify({ id }), { headers: corsHeaders });
      }

      if (path.startsWith("/api/questions/") && method === "GET") {
        const qId = path.split("/")[3];
        const auth = await getAuthUser();
        const q = await env.DB.prepare("SELECT * FROM questions WHERE id = ?").bind(qId).first();
        
        // Hide explanation if not authorized/revealed
        let authorized = false;
        if (auth) {
          const user = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(auth.email).first();
          if (q.author_id === user.id) authorized = true;
          else {
            const revealed = await env.DB.prepare("SELECT * FROM reveals WHERE user_id = ? AND question_id = ?").bind(user.id, qId).first();
            if (revealed) authorized = true;
          }
        }

        if (!authorized) {
          delete q.explanation;
          q.explanation_locked = true;
        }

        return new Response(JSON.stringify(q), { headers: corsHeaders });
      }

      return new Response("Not Found", { status: 404, headers: corsHeaders });
    } catch (err) {
      return new Response(err.message, { status: 500, headers: corsHeaders });
    }
  }
};
