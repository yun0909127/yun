// Vercel 서버 함수: 영수증·계획안을 Google Gemini로 읽어요.
// Google API 키는 Vercel 환경변수에만 두고, 브라우저에는 절대 보내지 않아요.
//   GOOGLE_API_KEY  (필수) Google AI Studio에서 만든 API 키  ※ GEMINI_API_KEY 이름도 돼요
//   GEMINI_MODEL    (선택) 쓸 모델 이름. 비우면 gemini-3.8-flash
//                   그 모델을 찾을 수 없으면(이름이 틀렸거나 종료) gemini-flash-latest로 한 번 더 시도해요
//   ACCESS_CODE     (선택) 팀 비밀번호. 넣으면 사이트 설정에 같은 비밀번호를 적은 사람만 쓸 수 있어요
const MAX_IMAGES = 5;
const MAX_PROMPT = 200000;
const DEFAULT_MODEL = 'gemini-3.8-flash';
const FALLBACK_MODEL = 'gemini-flash-latest';

module.exports = async (req, res) => {
  const key = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || '';
  const model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
  const code = process.env.ACCESS_CODE || '';
  res.setHeader('Cache-Control', 'no-store');

  // 사이트가 처음 열릴 때 "Gemini를 쓸 수 있는지"만 물어봐요 (키 값은 알려주지 않아요)
  if (req.method === 'GET') return res.status(200).json({ enabled: !!key, needCode: !!code, model });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method', message: 'POST만 받아요' });
  if (!key) return res.status(503).json({ error: 'no_key', message: 'Vercel 환경변수에 GOOGLE_API_KEY가 없어요' });
  if (code && req.headers['x-access-code'] !== code) return res.status(401).json({ error: 'bad_code', message: '팀 비밀번호가 맞지 않아요. 설정에서 확인해 주세요' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  const prompt = body && body.prompt;
  const images = (body && body.images) || [];
  if (typeof prompt !== 'string' || !prompt || prompt.length > MAX_PROMPT) return res.status(400).json({ error: 'bad_request', message: '요청 내용이 비었거나 너무 길어요' });
  if (!Array.isArray(images) || images.length > MAX_IMAGES || images.some(i => !i || !/^image\/(png|jpe?g|webp)$/.test(i.mime) || typeof i.data !== 'string')) {
    return res.status(400).json({ error: 'bad_request', message: '사진 형식이 맞지 않아요' });
  }

  const parts = [...images.map(i => ({ inline_data: { mime_type: i.mime, data: i.data } })), { text: prompt }];
  const call = async m => {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }),
    });
    return [r, await r.json().catch(() => ({}))];
  };
  let r, j, used = model;
  try {
    [r, j] = await call(model);
    // 모델 이름을 찾지 못하면(404) 최신 Flash 별칭으로 한 번 더 시도해요
    if (r.status === 404 && model !== FALLBACK_MODEL) { used = FALLBACK_MODEL; [r, j] = await call(FALLBACK_MODEL); }
  } catch (e) {
    return res.status(502).json({ error: 'upstream', message: 'Gemini에 연결하지 못했어요' });
  }
  if (!r.ok) {
    const limited = r.status === 429;
    return res.status(limited ? 429 : 502).json({ error: limited ? 'rate_limited' : 'upstream', message: limited ? 'Gemini 사용량 한도에 닿았어요. 잠시 뒤 다시 해 주세요' : `Gemini 오류 (${r.status}): ${(j.error && j.error.message) || ''}`.trim() });
  }
  const text = (((j.candidates || [])[0] || {}).content || {}).parts?.map(p => p.text || '').join('') || '';
  let data;
  try { data = JSON.parse(text); }
  catch (e) {
    const m = text.match(/\{[\s\S]*\}/);
    try { data = m && JSON.parse(m[0]); } catch (e2) { data = null; }
  }
  if (!data || typeof data !== 'object') return res.status(502).json({ error: 'invalid_json', message: 'Gemini 응답을 읽을 수 없어요' });
  return res.status(200).json({ data, model: used });
};
