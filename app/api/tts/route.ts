import { NextRequest, NextResponse } from "next/server";

const VOICES: Record<string, { name: string; lang: string }[]> = {
  edge: [
    { name: "晓晓（女，自然）",        lang: "zh" },
    { name: "云希（男，阳光）",        lang: "zh" },
    { name: "晓涵（女，温柔）",        lang: "zh" },
    { name: "晓墨（女，活泼）",        lang: "zh" },
    { name: "云扬（男，新闻）",        lang: "zh" },
    { name: "晓伊（女，情感）",        lang: "zh" },
    { name: "Jenny (F, Friendly)",    lang: "en" },
    { name: "Guy (M, News)",          lang: "en" },
    { name: "Aria (F, Natural)",      lang: "en" },
    { name: "Davis (M, Casual)",      lang: "en" },
    { name: "Sonia (F, British)",     lang: "en" },
    { name: "Ryan (M, British)",      lang: "en" },
  ],
};

// Voice ID → Azure voice name mapping
const VOICE_ID_MAP: Record<string, string> = {
  "晓晓（女，自然）":    "zh-CN-XiaoxiaoNeural",
  "云希（男，阳光）":    "zh-CN-YunxiNeural",
  "晓涵（女，温柔）":    "zh-CN-XiaohanNeural",
  "晓墨（女，活泼）":    "zh-CN-XiaomoNeural",
  "云扬（男，新闻）":    "zh-CN-YunyangNeural",
  "晓伊（女，情感）":    "zh-CN-XiaoyiNeural",
  "Jenny (F, Friendly)": "en-US-JennyNeural",
  "Guy (M, News)":        "en-US-GuyNeural",
  "Aria (F, Natural)":    "en-US-AriaNeural",
  "Davis (M, Casual)":    "en-US-DavisNeural",
  "Sonia (F, British)":   "en-GB-SoniaNeural",
  "Ryan (M, British)":    "en-GB-RyanNeural",
};

export async function GET() {
  return NextResponse.json(VOICES);
}

export async function POST(req: NextRequest) {
  const { text, voice, speed = 1.0 } = await req.json();

  if (!text?.trim()) {
    return NextResponse.json({ error: "text is empty" }, { status: 400 });
  }

  const azureKey = process.env.AZURE_TTS_KEY;
  const azureRegion = process.env.AZURE_TTS_REGION;

  if (!azureKey || !azureRegion) {
    return NextResponse.json(
      { error: "未配置 Azure TTS Key，请在 .env.local 中设置 AZURE_TTS_KEY 和 AZURE_TTS_REGION" },
      { status: 500 }
    );
  }

  const voiceName = VOICE_ID_MAP[voice] ?? "zh-CN-XiaoxiaoNeural";
  const ratePct = Math.round((speed - 1.0) * 100);
  const rateStr = ratePct >= 0 ? `+${ratePct}%` : `${ratePct}%`;

  const ssml = `
<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="zh-CN">
  <voice name="${voiceName}">
    <prosody rate="${rateStr}">${text.trim()}</prosody>
  </voice>
</speak>`.trim();

  const tokenRes = await fetch(
    `https://${azureRegion}.api.cognitive.microsoft.com/sts/v1.0/issueToken`,
    { method: "POST", headers: { "Ocp-Apim-Subscription-Key": azureKey } }
  );

  if (!tokenRes.ok) {
    return NextResponse.json({ error: "Azure 认证失败，请检查 Key 和 Region" }, { status: 500 });
  }

  const token = await tokenRes.text();

  const ttsRes = await fetch(
    `https://${azureRegion}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-16khz-128kbitrate-mono-mp3",
      },
      body: ssml,
    }
  );

  if (!ttsRes.ok) {
    const msg = await ttsRes.text();
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  const audio = await ttsRes.arrayBuffer();
  return new NextResponse(audio, {
    headers: { "Content-Type": "audio/mpeg" },
  });
}
