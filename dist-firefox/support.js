/* Support links and the daily feedback request, shared by the popup and the settings page.

   The feedback card in the popup shows on the first popup open of each day, starting the day
   after the popup was first opened, until the user leaves a review, sends feedback, or says
   they already did. It never shows on web pages and sends nothing anywhere: the only state is
   `feedback` in chrome.storage.local.                                                        */
(() => {
  const IS_FIREFOX = /firefox/i.test(globalThis.navigator?.userAgent || "");

  const LINKS = {
    coffee: "https://buymeacoffee.com/aksohag16b",
    feedback: "https://freeautorefresh.com/feedback/",
    review: IS_FIREFOX
      ? "https://addons.mozilla.org/firefox/addon/free-auto-refresh-extension/reviews/"
      : "https://chromewebstore.google.com/detail/kppnomplbmbngkolabchhbfkhkmdemdp/reviews",
  };

  const open = (url) => chrome.tabs.create({ url });

  // Local calendar day, e.g. "2026-12-11"
  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  async function getState() {
    try {
      const { feedback } = await chrome.storage.local.get("feedback");
      return feedback && typeof feedback === "object" ? feedback : {};
    } catch (e) {
      return {};
    }
  }

  const saveState = (feedback) => chrome.storage.local.set({ feedback }).catch(() => {});

  // True when the card should show now. Records today as shown, so it appears once a day.
  async function shouldAsk() {
    const st = await getState();
    if (st.done) return false;

    const day = today();
    if (!st.firstDay) {
      await saveState({ ...st, firstDay: day }); // let people try it for a day first
      return false;
    }

    if (st.firstDay === day || st.lastDay === day) return false;
    await saveState({ ...st, lastDay: day });
    return true;
  }

  async function markDone() {
    await saveState({ ...(await getState()), done: true, doneDay: today() });
  }

  // Wires every [data-support] element in root: coffee, review, feedback
  function wireLinks(root = document, onFeedbackGiven) {
    for (const node of root.querySelectorAll("[data-support]")) {
      const kind = node.dataset.support;
      if (!LINKS[kind]) continue;
      node.addEventListener("click", async (e) => {
        e.preventDefault();
        if (kind !== "coffee") {
          await markDone();
          onFeedbackGiven?.();
        }
        open(LINKS[kind]);
      });
    }
  }

  globalThis.ARSupport = { LINKS, shouldAsk, markDone, wireLinks };
})();
