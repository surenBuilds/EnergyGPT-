# EnergyGPT

EnergyGPT-ը հայերեն կրթական վեբ հավելված է էներգախնայողության մասին։

## Տեղային գործարկում

1. Տեղադրեք Node.js 20 կամ ավելի նոր տարբերակը։
2. Տերմինալում այս թղթապանակում գործարկեք `npm install`։
3. Գործարկեք `npm run dev`։
4. Բացեք Vite-ի ցուցադրած տեղային հասցեն։

## Gemini AI-ի միացում

Ստեղծեք Gemini API key Google AI Studio-ում, ապա Vercel նախագծի Settings → Environment Variables բաժնում ավելացրեք՝

- Name: `GEMINI_API_KEY`
- Value: ձեր API բանալին

Մի տեղադրեք API բանալին `src/` կոդի մեջ և մի հրապարակեք այն GitHub-ում։

## Vercel-ում հրապարակում

GitHub-ում վերբեռնեք նախագծի բոլոր ֆայլերը, ապա Vercel-ում ներմուծեք repository-ն։ Build command՝ `npm run build`, Output Directory՝ `dist`։ API ֆունկցիան գտնվում է `api/chat.js`-ում։
