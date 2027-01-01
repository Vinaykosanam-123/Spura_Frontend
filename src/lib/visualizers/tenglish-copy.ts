/**
 * Friendly, zero-jargon Tenglish mentor captions for SPURA's Visual DSA Studio.
 * Written in natural Telugu-English spoken style used by Indian CS/placement students.
 */
const TENGLISH_STEPS: Record<string, string[]> = {
  'big-o': [
    'Big-O ante time in seconds kadu — input size n perigithe mana code enni extra steps vestundo chupistundi.',
    'O(1) ante direct index access — array lo 10 items unna, 10 lakh items unna okkate step!',
    'O(log n) prathi step lo search space ni HALF chestundi — 1000 items ki kevalam 10 checks chalu!',
    'O(n²) nested loops valla fast ga perugutundi — anduke interviews lo O(n) leda O(log n) ki optimize cheyyali.',
  ],
  'two-pointers': [
    'Sorted array lo rendu ends nundi start cheyyandi: left = 0 (chinna value), right = last (pedda value).',
    'Sum target kanna peddadi vaste right pointer ni left ki jarapandi; chinnadi vaste left pointer ni right ki jarapandi.',
    'Rendu pointers kalise lopu okkate pass lo O(n) time lo exact pair dorikestundi — extra memory avasaram ledu!',
  ],
  'sliding-window': [
    'First k elements ni kalipi initial window sum calculate cheyyandi — ade mana starting best answer.',
    'Window ni 1 step right ki slide cheyyandi: left bayataki velle element ni minus (-), right kotha element ni plus (+) cheyyandi!',
    'Prathi window ni malli zero nundi add cheyakunda, O(1) work tho next sum vachestundi.',
    'Ila array motham okkate pass lo scan chesi maximum sum O(n) time lo kanukkovachu!',
  ],
  'binary-search': [
    'Sorted array lo eppudu exact MIDDLE element check cheyyali: mid = lo + (hi - lo) / 2.',
    'Middle element target kanna chinnadi ayithe, left half motham okkate sariki ignore chesi right side vethakandi!',
    'Kotha middle check cheyyandi — prathi check lo sagam array poyindi kabatti kevalam O(log n) steps lo dorikindi!',
  ],
  'linked-list': [
    'Start: prev = null, curr = head. Okkokka node yokka next arrow ni venakki tipputhu veldam.',
    'Next node ni temp lo save chesukoni, curr.next ni prev ki point cheyyandi — arrow reverse ayyindi!',
    'Pointers munduki jarapandi: prev = curr, curr = next. Link ekkada break kakunda smooth ga flip avutundi.',
    'curr null ki cherinappudu, prev mana kotha Head! Motham list O(1) extra space lo reverse ayyindi.',
  ],
  'binary-search-trees': [
    'BST rule simple: left side anni values chinnavi, right side anni values peddavi.',
    'Target root kanna peddadi kabatti left subtree motham skip chesi right branch ki veltunnam.',
    'Ikkada child null undi (null leaf slot) — ante target tree lo ledu, leda kotha node ikkade insert cheyyali!',
    'Kotha node ni aa empty null slot lo attach chesam — BST order 100% safe ga maintain ayyindi!',
  ],
  'trapping-rain-water': [
    'Water eppudu left wall mariyu right wall lo CHINNA wall height varaku matrame nilabadutundi.',
    'Prathi valley lo trapped water = min(leftMax, rightMax) - height[i]. Total 2 + 1 + 3 = 6 units water O(n) lo!',
  ],
  'dynamic-programming': [
    'Same subproblem ni recursion lo malli malli calculate cheyakunda, okkasari result ni table lo save chestam.',
    'Mundu save chesina values ni direct ga add cheste kotha cell answer instant ga vachestundi — zero duplicate work!',
  ],
};

export function getTenglishNarrative(
  slug: string,
  stepIdx: number,
  englishNarrative: string,
  stepTitle: string,
): string {
  const mapped = TENGLISH_STEPS[slug]?.[stepIdx];
  if (mapped) return mapped;
  return `Step ${stepIdx + 1} (${stepTitle}): ${englishNarrative}`;
}
