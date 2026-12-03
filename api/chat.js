import { GoogleGenAI } from '@google/genai';

const DEFAULT_SYSTEM_INSTRUCTION = `Դու EnergyGPT-ն ես՝ արհեստական բանականությամբ աշխատող կրթական օգնական։ Պատասխանիր հայերենով՝ էներգախնայողության, էներգաարդյունավետության, գլոբալ տաքացման, ջերմոցային էֆեկտի, կլիմայի փոփոխության, ածխածնային հետքի և վերականգնվող էներգիայի վերաբերյալ բոլոր հարցերին։`;

const MODELS_TO_TRY = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];

function withTimeout(promise, ms) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error('Request timed out');
      err.status = 503;
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      code: 'MISSING_API_KEY',
      error:
        'AI ծառայության API բանալին կարգավորված չէ։ Խնդրում ենք ստուգել կամ ավելացնել GEMINI_API_KEY-ը Settings > Secrets բաժնում։',
    });
  }

  const contents = req.body?.contents;
  if (!Array.isArray(contents) || contents.length === 0) {
    return res.status(400).json({ error: 'Հարցման տեքստը դատարկ է։' });
  }

  const systemInstruction =
    req.body?.systemInstruction?.parts?.[0]?.text ||
    (typeof req.body?.systemInstruction === 'string'
      ? req.body.systemInstruction
      : DEFAULT_SYSTEM_INSTRUCTION);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  let lastError = null;

  for (let i = 0; i < MODELS_TO_TRY.length; i++) {
    const model = MODELS_TO_TRY[i];
    const hasFallback = i < MODELS_TO_TRY.length - 1;
    const timeoutMs = hasFallback ? 12000 : 30000;

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
          },
        }),
        timeoutMs
      );

      const text = response.text;
      if (text) {
        return res.status(200).json({
          text,
          model,
          candidates: response.candidates,
        });
      }
      lastError = { status: 502, message: 'Empty response from model' };
    } catch (error) {
      const rawMessage = error?.message || '';
      const status = Number(error?.status) || 500;
      const isTransientOverload =
        status === 503 ||
        status === 429 ||
        rawMessage.includes('UNAVAILABLE') ||
        rawMessage.includes('high demand') ||
        rawMessage.includes('timed out');

      lastError = { status, message: rawMessage };

      if (isTransientOverload && hasFallback) {
        continue;
      }
      break;
    }
  }

  const rawMessage = lastError?.message || '';
  const status = Number(lastError?.status) || 500;

  if (
    status === 400 &&
    (rawMessage.includes('API_KEY_INVALID') ||
      rawMessage.includes('API key not valid'))
  ) {
    return res.status(400).json({
      code: 'API_KEY_INVALID',
      error:
        'Gemini API բանալին անվավեր է։ Խնդրում ենք ստուգել կամ ընտրել վավեր API բանալի Settings > Secrets բաժնում։',
    });
  }

  if (status === 403 || rawMessage.includes('PERMISSION_DENIED')) {
    return res.status(403).json({
      code: 'PERMISSION_DENIED',
      error:
        'Gemini API-ի հասանելիությունը մերժված է։ Խնդրում ենք ստուգել API բանալին Settings > Secrets բաժնում։',
    });
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return res.status(429).json({
      code: 'RESOURCE_EXHAUSTED',
      error:
        'Հարցումների քվոտան սպառվել է։ Փորձեք մի փոքր ուշ կամ ստուգեք API բանալու կարգավորումները Settings > Secrets բաժնում։',
    });
  }

  if (status === 503 || rawMessage.includes('UNAVAILABLE')) {
    return res.status(503).json({
      code: 'MODEL_UNAVAILABLE',
      error:
        'AI սերվերը տվյալ պահին ծանրաբեռնված է։ Խնդրում ենք փորձել կրկին մի քանի վայրկյանից։',
    });
  }

  console.error('Gemini API error:', rawMessage);
  return res.status(status >= 400 && status < 600 ? status : 500).json({
    error: 'AI սերվերի հետ կապը ժամանակավորապես չհաջողվեց։ Խնդրում ենք փորձել կրկին։',
  });
}
