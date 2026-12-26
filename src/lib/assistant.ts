/**
 * Marketing assistant: understands English and Russian text (voice is transcribed in the browser
 * with the Web Speech API and arrives here as text). Rule-based, so it works with no paid AI.
 */
import * as db from "./db";

export type Intent =
  | "promote_cartoon" | "promote_all_episodes" | "create_reels" | "find_audience" | "promote_business"
  | "show_results" | "pause" | "resume" | "set_mode" | "spend_money" | "unknown";

export type Parsed = { intent: Intent; lang: "en" | "ru"; business?: string; mode?: "approval" | "automatic" };

const has = (s: string, ...w: string[]) => w.some((x) => s.includes(x));
export function detectLang(t: string): "en" | "ru" { return /[а-яё]/i.test(t) ? "ru" : "en"; }

export function parseCommand(raw: string): Parsed {
  const t = raw.toLowerCase().trim(); const lang = detectLang(t);
  const business = has(t, "lifejoy", "life joy", "лайфджой", "лайф джой") ? "LifeJoy"
    : has(t, "pet spa", "пет спа", "груминг") ? "Martana Pet Spa"
    : has(t, "mariza", "мариза", "cartoon", "мульт", "episode", "эпизод", "серi", "сери", "kids") ? "Martana Kids Studio" : undefined;
  const base = { lang, business } as const;

  if (has(t, "buy ad", "boost", "paid ad", "ad budget", "spend", "купи реклам", "платн", "бюджет на рекл", "потрат")) return { ...base, intent: "spend_money" };
  if (has(t, "pause", "stop marketing", "пауза", "останов", "приостанов")) return { ...base, intent: "pause" };
  if (has(t, "resume", "unpause", "продолж марк", "возобнов", "запусти маркетинг")) return { ...base, intent: "resume" };
  if (has(t, "approval mode", "ask me before", "режим подтвержд", "спрашивай")) return { ...base, intent: "set_mode", mode: "approval" };
  if (has(t, "automatic mode", "auto mode", "publish automatically", "автоматическ")) return { ...base, intent: "set_mode", mode: "automatic" };
  if (has(t, "result", "report", "analytic", "stats", "how is", "how are", "результат", "статистик", "отчет", "отчёт", "аналитик")) return { ...base, intent: "show_results" };
  if (has(t, "audience", "parents", "communit", "аудитори", "родител", "сообществ")) return { ...base, intent: "find_audience" };
  if (has(t, "reel", "clip", "short", "рилс", "ролик", "клип", "шортс")) return { ...base, intent: "create_reels" };
  if (has(t, "all ", "every", "continuous", "всех", "все эпизод", "все серии", "постоянно", "непрерывно") && has(t, "episode", "cartoon", "эпизод", "мульт", "сери")) return { ...base, intent: "promote_all_episodes", business: business ?? "Martana Kids Studio" };
  if (has(t, "new cartoon", "new episode", "нов") && has(t, "cartoon", "episode", "мульт", "эпизод", "сери")) return { ...base, intent: "promote_cartoon", business: business ?? "Martana Kids Studio" };
  if (has(t, "promote", "продвин", "рекламир", "раскрут")) return { ...base, intent: "promote_business" };
  return { ...base, intent: "unknown" };
}

const T = {
  en: {
    unknown: "I didn't catch a marketing command. Try: “Promote my new cartoon”, “Create new promotional Reels”, “Find parents of children 2–6”, “Show my marketing results”.",
    spend: "I never spend money on ads. The advertising budget is $0.00 and stays that way unless you change it yourself on the Marketing Budget page.",
    paused: "Marketing is paused everywhere. Nothing will be published until you resume.",
    resumed: "Marketing resumed.",
  },
  ru: {
    unknown: "Не поняла команду. Попробуйте: «Продвигай мой новый мультфильм», «Создай новые рилсы», «Найди родителей детей 2–6 лет», «Покажи результаты».",
    spend: "Я не трачу деньги на рекламу. Рекламный бюджет $0.00, и он останется таким, пока вы сами не измените его на странице «Маркетинговый бюджет».",
    paused: "Маркетинг приостановлен везде. Ничего не будет опубликовано, пока вы не возобновите.",
    resumed: "Маркетинг возобновлён.",
  },
};

async function ensureBusiness(name: string) {
  const ex = (await db.list("businesses", (b) => b.name === name))[0];
  return ex ?? db.insert("businesses", { name, active: true });
}
async function ensureCampaign(business: string, kind: string, title: string, extra: object = {}) {
  const b = await ensureBusiness(business);
  const ex = (await db.list("campaigns", (c) => c.business_id === b.id && c.kind === kind && c.status !== "archived"))[0];
  if (ex) return { campaign: ex, created: false };
  // No end date: campaigns run until paused or archived.
  return { campaign: await db.insert("campaigns", { business_id: b.id, kind, title, status: "active", ends_at: null, budget_usd: 0, ...extra }), created: true };
}

export async function runCommand(raw: string): Promise<{ parsed: Parsed; reply: string }> {
  const p = parseCommand(raw); const L = T[p.lang]; const ru = p.lang === "ru";
  let reply = L.unknown;
  switch (p.intent) {
    case "spend_money": reply = L.spend; break;
    case "pause": await db.saveSettings({ paused: true }); reply = L.paused; break;
    case "resume": await db.saveSettings({ paused: false }); reply = L.resumed; break;
    case "set_mode": await db.saveSettings({ mode: p.mode! });
      reply = ru ? (p.mode === "approval" ? "Режим подтверждения включён: я готовлю посты и жду вашего одобрения." : "Автоматический режим включён для одобренных категорий.") : (p.mode === "approval" ? "Approval Mode on: I prepare posts and wait for your OK." : "Automatic Mode on for approved categories."); break;
    case "promote_cartoon": case "promote_all_episodes": {
      const all = p.intent === "promote_all_episodes";
      const { created } = await ensureCampaign(p.business!, all ? "all_episodes" : "new_cartoon", all ? "Promote all Mariza and Friends episodes" : "Promote new cartoons");
      reply = ru ? (created ? "Готово. Бессрочная кампания создана: она сама продвигает мультфильмы без даты окончания, бюджет $0." : "Эта кампания уже работает без срока окончания.")
        : (created ? "Done. An ongoing campaign with no end date is now running at $0 budget." : "That campaign is already running with no end date.");
      break; }
    case "promote_business": {
      const name = p.business ?? "LifeJoy"; const { created } = await ensureCampaign(name, "business", `Promote ${name}`);
      reply = ru ? `${created ? "Кампания создана" : "Кампания уже есть"}: ${name} (органика, $0).` : `${created ? "Campaign created" : "Campaign already exists"}: ${name} (organic, $0).`; break; }
    case "create_reels": {
      const cartoons = await db.list("cartoons", (c) => c.ready_for_promotion);
      for (const c of cartoons.slice(0, 3)) await db.insert("clips", { cartoon_id: c.id, status: "queued", reason: "assistant command" });
      reply = cartoons.length ? (ru ? `Поставила в очередь рендер рилсов для ${Math.min(3, cartoons.length)} мультфильмов.` : `Queued Reel rendering for ${Math.min(3, cartoons.length)} cartoons.`)
        : (ru ? "Нет мультфильмов, отмеченных «готов к продвижению». Отметьте мультфильм в Martana AI Studio или добавьте на странице «Библиотека»." : "No cartoons are marked ready for promotion yet. Mark one in Martana AI Studio or add it on the Content Library page."); break; }
    case "find_audience": {
      const ideas = [
        { name: "Parents of toddlers 2–6", kind: "interest", where: "Instagram & Pinterest", hashtags: ["#toddlermom", "#kidscartoons", "#preschoolactivities"] },
        { name: "Moms of young children (Russian-speaking)", kind: "language", where: "YouTube, TikTok", hashtags: ["#мамаидети", "#мультикидлядетей", "#развитиедетей"] },
        { name: "Facebook parenting groups", kind: "community", where: "Facebook Groups (manual posting only)", hashtags: [] },
      ];
      for (const a of ideas) if (!(await db.list("audiences", (x) => x.name === a.name)).length) await db.insert("audiences", { ...a, source: "assistant", status: "suggested" });
      reply = ru ? "Добавила предложения аудиторий на страницу «Поиск аудитории». Для групп Facebook я только готовлю текст для публикации вручную." : "Added audience suggestions on the Audience Discovery page. For Facebook groups I only prepare text for you to post manually."; break; }
    case "show_results": {
      const posts = await db.list("posts"); const done = posts.filter((x) => x.status === "published");
      const views = done.reduce((s, x) => s + (x.metrics?.views ?? 0), 0);
      reply = ru ? `Опубликовано: ${done.length}, ожидают одобрения: ${posts.filter((x) => x.status === "needs_approval").length}, просмотры: ${views}.`
        : `Published: ${done.length}, awaiting approval: ${posts.filter((x) => x.status === "needs_approval").length}, views: ${views}.`; break; }
  }
  await db.insert("commands", { text: raw, intent: p.intent, lang: p.lang, reply });
  return { parsed: p, reply };
}
