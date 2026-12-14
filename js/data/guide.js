/* Dosta — User guide content, in plain words. Each topic is a list of blocks:
   p (paragraph), list, example, tip, qa (questions and answers), terms (word list), go (link to a screen). */
(function (BR) {
  "use strict";

  BR.guide = [
    {
      id: "big-idea",
      title: "What Dosta does",
      blocks: [
        { p: "Dosta answers one question: how much can I spend today without running short later?" },
        { p: "It looks at your pay, your bills and your everyday spending for the whole year ahead. Then it gives you one number: what you can spend each day until your next payday. That number already allows for every bill, including big yearly ones like car rego and insurance." },
        { example: "It's Monday 9 November. You're paid $1,700 every fortnight, your next payday is Thursday 19 November, and there's $1,240 in your account. After rent, power, your phone, groceries and a little for car insurance, Dosta says: you can spend $41 a day until payday." },
        { p: "Everything stays on this computer. Dosta never connects to the internet, so nothing about your money is sent anywhere." },
        { go: { route: "today", label: "Go to Today" } }
      ]
    },
    {
      id: "start",
      title: "Getting started",
      blocks: [
        { p: "The first time you open Dosta, it asks five short questions: your pay, your bank balance, your bills, your everyday spending, and then it shows your result. It takes about ten minutes. Have these handy:" },
        { list: [
          "How much you're paid, how often, and when your next payday is",
          "How much is in your everyday bank account right now",
          "Your regular bills, such as rent, power, phone, insurance and subscriptions",
          "Roughly what you spend on everyday things like food and petrol"
        ] },
        { tip: "Don't worry about getting everything perfect. You can add, change or remove anything later in Bills & spending." },
        { tip: "Want to look around first? Settings has Load example data, which fills the app with a made-up plan. You can undo it straight away." }
      ]
    },
    {
      id: "today",
      title: "Today: your daily number",
      blocks: [
        { p: "Today shows what you can spend each day until payday, and how things are looking overall:" },
        { list: [
          "On track: every bill is covered, with room to spare.",
          "Tight: bills are covered, but a heavier pay period is coming. Go a little easy.",
          "Short: there isn't quite enough to cover everything before payday. Dosta shows what you can do about it."
        ] },
        { p: "Keep your balance up to date. Every few days, check your bank app and type in what's there. The fresher your balance, the more accurate your number." },
        { p: "Bills paid by automatic payment or direct debit are counted as paid on their due date, so there's nothing to do. For bills you pay yourself, Dosta asks whether you've paid them once the due date has passed." },
        { example: "If your balance is a few days old, Dosta assumes you've spent your usual daily amount since then. That way it never tells you that you have more than you really do." },
        { go: { route: "today", label: "Go to Today" } }
      ]
    },
    {
      id: "bills",
      title: "Bills and everyday spending",
      blocks: [
        { p: "Add every regular bill, however often it comes: weekly, fortnightly, monthly, every few months or once a year." },
        { p: "Big yearly bills are where budgets usually come unstuck. Dosta spreads them out, so the money is there when the bill arrives." },
        { example: "Car insurance of $600 a year works out to roughly $23 a fortnight. You don't pay that to anyone. It simply stays in your account, waiting for the bill." },
        { p: "Everyday spending is for things without a fixed bill, like groceries, petrol and takeaways. Your best guess is fine, and you can adjust it as you go." },
        { tip: "Not sure what your bills are? On your bank statement, look for automatic payments (often shown as AP) and direct debits (DD)." },
        { p: "When you change a bill's amount, Dosta asks whether the price changed or you're fixing a mistake. Price changes are remembered, so the list can show \"Up $3 since Mar 2026\"." },
        { p: "Power and gas usually cost more in winter. Tick This amount changes during the year to give each month its own amount." },
        { tip: "Add your hourly pay after tax in Settings, and each bill shows how many hours of work it takes. It's an eye-opener for subscriptions." },
        { go: { route: "bills", label: "Go to Bills & spending" } }
      ]
    },
    {
      id: "pay-ends",
      title: "Fixed-term work and pay that ends",
      blocks: [
        { p: "If your job or contract has an end date, tell Dosta. In Bills & spending, under Pay, edit your pay and answer Does it end? You can give the last day, or how many pays are left." },
        { p: "Your daily number then plans up to your last pay, and Today shows how long the money you've kept would cover your bills after that." },
        { example: "Your contract ends on 18 December, so your last pay is Thursday 17 December. Today might say: after that, the money you've kept covers your bills and everyday spending until about 15 January." },
        { p: "Want a cushion for the time between jobs? Choose to keep your bills covered for 2, 4, 8 or 12 weeks after the pay ends. Your daily number then sets a little aside, starting now." },
        { tip: "Got a new job or an extension? Add the new pay and make it your main pay, or change the end date." },
        { go: { route: "bills/pay", label: "Go to Pay" } }
      ]
    },    
    {
      id: "payday",
      title: "Payday plan",
      blocks: [
        { p: "On payday, the Payday plan shows where the money should go:" },
        { list: [
          "Bills this pay period: everything due before your next payday.",
          "Savings: the transfers to make for your goals. Tick each one when it's done.",
          "Kept for later: money to leave in your account for bills after this pay period, like next month's rent or a yearly bill.",
          "Spending money: what's left for everyday life."
        ] },
        { tip: "Print the plan and stick it on the fridge, so everyone at home can see it." },
        { go: { route: "payday", label: "Go to Payday plan" } }
      ]
    },
    {
      id: "ahead",
      title: "Look ahead",
      blocks: [
        { p: "Look ahead shows the coming year, one pay period at a time, so there are no surprises:" },
        { list: [
          "Overview: a chart of how your balance should go, with heavy periods marked.",
          "Table: the same thing, period by period.",
          "Calendar: every bill and payday on a calendar."
        ] },
        { p: "It also spots bonus pays. If you're paid fortnightly, most years have two months with three paydays instead of two. Dosta shows when they are, so you can plan something useful for them." },
        { p: "To take your plan with you, open the fridge sheet: one printed page with the next three months of paydays and bills, with boxes to tick. Or export your bills and paydays to your calendar, with a reminder the day before each bill." },
        { go: { route: "ahead", label: "Go to Look ahead" } }
      ]
    },
    {
      id: "goals",
      title: "Goals",
      blocks: [
        { p: "A goal is something you're saving for: a holiday, Christmas, or a rainy-day fund. Tell Dosta how much you need and how much to put aside each pay, and it shows when you'll get there. Or give it a date, and it works out how much to put aside." },
        { p: "Your daily number already allows for your goals. If money gets tight, pause a goal and pick it up again later." },
        { go: { route: "goals", label: "Go to Goals" } }
      ]
    },
    {
      id: "whatif",
      title: "What if",
      blocks: [
        { p: "What if lets you try changes without touching your real plan. For example:" },
        { list: [
          "What if I cancelled a streaming subscription?",
          "What if the rent goes up?",
          "What if I picked up extra shifts?",
          "What if I took on a car loan?"
        ] },
        { p: "You'll see your numbers now and with the changes, side by side. If you like the result, apply it to your plan. If not, just clear it." },
        { p: "Even out looks for better due dates for your monthly bills. Many companies let you choose when a bill comes out, and moving just one can turn a tough fortnight into an easy one." },
        { go: { route: "whatif", label: "Go to What if" } }
      ]
    },
    {
      id: "safe",
      title: "Keeping your plan safe",
      blocks: [
        { p: "Your plan lives only in this web browser, on this computer. That keeps it private, but it also means it's up to you to look after it:" },
        { list: [
          "Backups: a backup is a small file you can keep on a USB stick or another computer. Make one from Settings now and then. Dosta reminds you.",
          "Password-protected backups: use these for copies that leave the computer. Nobody can open them without the password.",
          "Automatic safety copies: Dosta quietly keeps copies from the last few days inside the browser, in case something goes wrong.",
          "Password lock: on a shared computer, lock your plan so nobody else can open it. It locks itself after 15 minutes without use."
        ] },
        { tip: "Clearing your browser's history or site data can delete your plan. With a recent backup, you can always get it back." },
        { p: "Passwords can't be recovered. Write yours down and keep it somewhere safe." },
        { go: { route: "settings", label: "Go to Settings" } }
      ]
    },
    {
      id: "faq",
      title: "Common questions",
      blocks: [
        { qa: [
          { q: "Why is my daily number lower than I expected?", a: "Usually because Dosta is setting money aside for a bigger bill that's coming, like a yearly one, or because of your safety buffer. Look ahead shows which bills are on the way." },
          { q: "What's the safety buffer?", a: "An amount your balance should never drop below, as a cushion for surprises. You can change it in Settings. A bigger buffer is safer; a smaller one gives you more spending money." },
          { q: "My pay was different this time.", a: "Update your balance on Today. If your pay has changed for good, update it in Bills & spending, under Pay." },
          { q: "I missed a bill or paid it late.", a: "Update your balance, and tick the bill once it's paid. Dosta always works from what's actually in your account." },
          { q: "Does it connect to my bank?", a: "No. It never connects to the internet at all, so you type in your balance yourself. That's what keeps your information private." },
          { q: "I'm not in New Zealand. Can I still use it?", a: "Yes. In Settings, choose your currency: New Zealand or Australian dollars, or one of the Pacific currencies. Free money help and the suggested bill names are still New Zealand ones for now." },
          { q: "Does changing the currency convert my amounts?", a: "No. It only changes how amounts are shown. If you switch, check that your amounts and safety buffer still look right." },
          { q: "Can I use it on another computer?", a: "Your plan stays in the browser where you made it. To move it, make a backup, then restore it on the other computer from Settings." },
          { q: "Is this financial advice?", a: "No. Dosta is a planning tool. It does the sums, but you know your situation best. For free, confidential advice, see Free money help." }
        ] }
      ]
    },
    {
      id: "words",
      title: "Words we use",
      blocks: [
        { terms: [
          { term: "Payday", meaning: "The day your pay arrives in your account." },
          { term: "Pay period", meaning: "The time from one payday to the next." },
          { term: "Safety buffer", meaning: "An amount your balance should never drop below." },
          { term: "Free money", meaning: "What's left each pay period once every bill, goal and everyday cost is covered." },
          { term: "Spending money", meaning: "What you can spend from now until your next payday." },
          { term: "Kept for later", meaning: "Money that stays in your account for bills after this pay period." },
          { term: "Bonus pay", meaning: "A month with an extra payday. If you're paid fortnightly, this usually happens twice a year." },
          { term: "Automatic payment (AP)", meaning: "A regular payment you set up from your account, like rent." },
          { term: "Direct debit (DD)", meaning: "A payment a company takes from your account, like power or insurance." }
        ] },
        { go: { route: "help", label: "Free money help" } }
      ]
    }
  ];
})(window.BR);