// =====================================================================
// "How this page works" guides. Each page's header has a Guide button
// that shows the guide for that page: what the page is for, what each
// button does (and what happens after), and things worth knowing.
//
// The key is the page's route id, as TanStack Router names it in
// src/routeTree.gen.ts, e.g. "/_main/Cars/" or "/_main/Cars/$carId".
// To add a guide for a new page, add an entry here. Keep it short and
// say what happens, not how the code works.
// =====================================================================

export interface GuideAction {
  // The button or control, as it reads on screen.
  label: string;
  // What happens when you use it.
  result: string;
}

export interface PageGuide {
  intro: string;
  actions: GuideAction[];
  // Things that often surprise people.
  tips?: string[];
}

// Said on every page that has a Delete or Remove button.
const NOTHING_IS_DELETED =
  "Nothing is deleted for good: Delete moves a record to the Archive, with who did it and why.";

// Said wherever a change asks for a reason.
const REASONS_ARE_LOGGED =
  "Changes ask for a short reason. It is saved in the Logs with your name.";

export const PAGE_GUIDES: Record<string, PageGuide> = {
  "/_main/Home": {
    intro: "Today at a glance: cars going out and coming back, and anything overdue.",
    actions: [
      { label: "Number cards", result: "Open the list behind the number, already filtered." },
      {
        label: "Today at the counter",
        result: "Click a booking to open it and hand over or take back the car.",
      },
      { label: "Analytics / Reports", result: "Trends, money and downloads for any period." },
    ],
  },

  "/_main/Reports": {
    intro:
      "Totals for a period: money in and out, tax, bookings per branch and how busy each car was.",
    actions: [
      {
        label: "Period / From / To",
        result:
          "Pick a ready-made period or your own dates. Days are counted in the business's time zone, both ends included.",
      },
      {
        label: "CSV / Excel",
        result: "Download that table. CSV opens anywhere; Excel keeps the money formats.",
      },
      {
        label: "Download all (Excel)",
        result:
          "One Excel file with a sheet per table, plus the bookings, payments and tax invoices behind them.",
      },
    ],
    tips: [
      "Money paid from a deposit is counted once, when the deposit was paid.",
      "Tax is taken from issued tax invoices; void ones don't count.",
      "The period is shared with Analytics.",
    ],
  },

  "/_main/Analytics": {
    intro:
      "How the business is growing: each number is compared with the period of the same length just before.",
    actions: [
      {
        label: "Period",
        result: "Short periods are charted per day, longer ones per week or month.",
      },
      { label: "Hover a chart", result: "Shows the exact number for that day, week or month." },
      {
        label: "Busiest and quietest cars",
        result: "Click a plate to open the car. Quiet cars may be worth moving to a busier branch.",
      },
    ],
    tips: [
      "Green and red arrows show whether a change is good or bad for that number (more complaints is red).",
    ],
  },

  "/_main/Users/": {
    intro: "Customers who use the Flux app.",
    actions: [
      {
        label: "Add user",
        result: "Adds a customer by hand, e.g. someone booking at the counter.",
      },
      {
        label: "Click a row",
        result: "Opens the customer: profile, licence, verification, bookings and complaints.",
      },
    ],
  },

  "/_main/Users/$userId": {
    intro: "One customer and everything linked to them.",
    actions: [
      { label: "Edit", result: "Change their details and licence. Asks for a reason." },
      { label: "New booking", result: "Starts a booking for this customer." },
      {
        label: "Add request",
        result: "Starts an identity check for them, e.g. when they show documents at the counter.",
      },
      { label: "Raise complaint", result: "Records a problem they reported." },
      {
        label: "Delete",
        result: "Moves the customer to the Archive. Their bookings and payments are kept.",
      },
    ],
    tips: [
      "A customer whose licence has expired, or who is too young, can't be handed a car.",
      "The Website card shows when they signed up and were last seen on the website, and what they did there.",
      "Status controls the website too: Suspended puts the account on hold (they can look and cancel, not book), Banned closes it.",
      NOTHING_IS_DELETED,
    ],
  },

  "/_main/WebsiteActivity": {
    intro: "What customers do on the customer website, newest first.",
    actions: [
      {
        label: "Filter by what they did",
        result: "Shows only sign-ups, booking requests, cancellations and so on.",
      },
      {
        label: "Customer name",
        result: "Opens the customer's page, where you can change their status.",
      },
      {
        label: "Open booking",
        result: "Opens the booking the activity is about, to confirm or cancel it.",
      },
      {
        label: "Booking requests waiting",
        result: "Opens Bookings filtered to website requests that still wait for an admin.",
      },
    ],
    tips: [
      "Admins who can act also get a bell message for each new booking request, licence check, complaint and question from the website.",
      "To stop someone using the website, set their status on their page: Suspended (on hold) or Banned (closed). It applies straight away.",
    ],
  },

  "/_main/Verification": {
    intro: "Identity documents customers sent. The oldest requests come first.",
    actions: [
      {
        label: "Add request",
        result: "Starts a check for a customer and lets you attach their documents.",
      },
      { label: "Approve", result: "The customer is marked as verified and can rent." },
      {
        label: "Reject",
        result: "The customer stays unverified. Your reason is kept with the request.",
      },
    ],
  },

  "/_main/Bookings/": {
    intro: "Every rental: who has which car, where and when.",
    actions: [
      {
        label: "New booking",
        result:
          "Pick a customer, car, branches and times. The price is worked out from the car's rate and pricing rules.",
      },
      {
        label: "Click a row",
        result:
          "Opens the booking to confirm it, hand over or take back the car, and take payments.",
      },
    ],
    tips: [
      "A pickup or return outside the branch's opening hours shows a warning, but is allowed.",
      "Bookings with a Website badge were asked for by the customer on the website. They stay Pending until you confirm them; use the source filter to see only those.",
    ],
  },

  "/_main/Bookings/$bookingId": {
    intro: "One rental from start to finish: confirm, hand over, take back, and settle the money.",
    actions: [
      {
        label: "Confirm",
        result:
          "The booking is confirmed and the car is held for these dates. A customer with a website login gets a message.",
      },
      {
        label: "Hand over car",
        result:
          "Record the odometer, fuel and condition, and the customer signs the rental agreement. The car becomes In use.",
      },
      {
        label: "Take back car",
        result:
          "Record the return check. Late return, fuel, cleaning, damage and one-way fees are added automatically where they apply. The car becomes Available.",
      },
      {
        label: "Record payment",
        result: "Adds a payment, deposit or refund. Paid payments get a receipt number.",
      },
      {
        label: "Add charge / Waive",
        result:
          "Adds an extra charge, or waives one with a reason (it stays on the booking, marked waived).",
      },
      {
        label: "Issue invoice / Void",
        result:
          "Issues a numbered tax invoice. A void invoice stays on file; issue a new one after.",
      },
      {
        label: "No-show / Cancel booking",
        result: "Ends the booking without a rental. A no-show can't be undone.",
      },
    ],
    tips: [REASONS_ARE_LOGGED],
  },

  "/_main/Bookings/$bookingId_/agreement": {
    intro: "The rental agreement the customer signed, ready to print.",
    actions: [
      {
        label: "Print",
        result: "Use your browser's Print (Ctrl/⌘ + P) to print or save it as a PDF.",
      },
    ],
  },

  "/_main/Payments": {
    intro: "All money taken and refunded. Payments are recorded on the booking page.",
    actions: [
      { label: "Filters", result: "Show one kind, method or status of payment." },
      { label: "Click a row", result: "Opens the booking the payment belongs to." },
    ],
    tips: ["Refunds can't be more than what is left of the payment they refund."],
  },

  "/_main/Receipts/$paymentId": {
    intro: "A receipt for a paid payment, ready to print.",
    actions: [
      {
        label: "Print",
        result: "Use your browser's Print (Ctrl/⌘ + P) to print or save it as a PDF.",
      },
    ],
  },

  "/_main/Invoices/$invoiceId": {
    intro: "A tax invoice, as issued. Invoices never change: void one and issue a new one instead.",
    actions: [
      {
        label: "Print",
        result: "Use your browser's Print (Ctrl/⌘ + P) to print or save it as a PDF.",
      },
    ],
  },

  "/_main/Fines": {
    intro:
      "Traffic fines and tolls for our cars, matched to the rental that had the car at the time.",
    actions: [
      {
        label: "Enter fine",
        result: "Record a fine. The customer who had the car at that time is found for you.",
      },
      {
        label: "Charge",
        result: "Adds the fine plus the admin fee to the booking's extra charges.",
      },
      { label: "Click a fine", result: "Edit it or change its status." },
    ],
  },

  "/_main/Pricing": {
    intro:
      "Rules that change the daily price, the fees added when a car comes back, and the rental agreement text.",
    actions: [
      {
        label: "Add rule",
        result:
          "e.g. weekends 15% dearer, or 10% off rentals of 7+ days. New bookings use it straight away.",
      },
      {
        label: "Turn off",
        result:
          "New bookings stop using it. Rules are never deleted, so old bookings still show what priced them.",
      },
      {
        label: "Fees, country and tax",
        result:
          "Late return, fuel, cleaning and fine admin fees; the country, currency, time zone, distance unit and tax; and the business details on invoices.",
      },
    ],
    tips: ["Bookings already made keep their price."],
  },

  "/_main/Branches/": {
    intro: "Where customers pick up and return cars.",
    actions: [
      {
        label: "Add branch",
        result: "Adds a branch with its address, contact details and one-way fee.",
      },
      {
        label: "Click a branch",
        result: "Opens its day: pickups and returns, cars, staff, hours and transfers.",
      },
    ],
  },

  "/_main/Branches/$branchId": {
    intro:
      "One branch's day: who is picking up and returning, the cars here, the staff and transfers.",
    actions: [
      { label: "Edit", result: "Change the details, manager, parking and one-way fee." },
      {
        label: "Set hours",
        result:
          "Opening hours per day, in the business's time zone. Bookings outside them get a warning.",
      },
      {
        label: "Move a car",
        result:
          "Plans a transfer to another branch. The car changes branch when you mark it Arrived.",
      },
      { label: "Add staff", result: "Adds a worker to this branch." },
    ],
    tips: ["A car booked for pickup here can't be moved away."],
  },

  "/_main/Staff/": {
    intro:
      "People who work at the branches but don't use this panel: drivers, valets, mechanics, cleaners and the desk.",
    actions: [
      { label: "Add staff", result: "Their job, branch, employment type and contact details." },
      { label: "Filters", result: "Show one branch, job, employment type or status." },
      { label: "Click a person", result: "Opens their details." },
    ],
    tips: [
      "You get a reminder in the bell 30 days before a contract ends or a driver's licence expires.",
    ],
  },

  "/_main/Staff/$staffId": {
    intro: "One staff member's job, employment and contact details.",
    actions: [
      { label: "Edit", result: "Change their details. Asks for a reason." },
      {
        label: "Delete",
        result:
          "Moves them to the Archive. If they just stopped working here, edit them and set the status to Left instead.",
      },
    ],
    tips: [NOTHING_IS_DELETED],
  },

  "/_main/Cars/": {
    intro: "The fleet, as a table or as a board with a column per status.",
    actions: [
      { label: "Table / Board", result: "Switch views. The panel remembers your choice." },
      {
        label: "Drag a card (board)",
        result: "Move a car to Available, Maintenance or Inactive. You are asked why.",
      },
      {
        label: "Status button",
        result: "Change a car's status without dragging (works with a keyboard or on a phone).",
      },
      { label: "Add car", result: "Adds a car with its rate, branch, registration and insurance." },
    ],
    tips: ["In use is set by handing a car over on a booking, and cleared by taking it back."],
  },

  "/_main/Cars/$carId": {
    intro: "One car: its details, registration, insurance, service and recent rentals.",
    actions: [
      { label: "Edit", result: "Change the car's details. Asks for a reason." },
      {
        label: "Status button",
        result: "Make it available, put it in maintenance or take it out of the fleet.",
      },
      {
        label: "Delete",
        result:
          "Moves the car to the Archive. Only a car with no unfinished booking can be deleted.",
      },
    ],
    tips: [
      "Registration, insurance and service reminders appear in the bell before they are due.",
      NOTHING_IS_DELETED,
    ],
  },

  "/_main/Maintenance": {
    intro: "Services, repairs and inspections. A car being worked on can't be rented.",
    actions: [
      { label: "Add work", result: "Plans or records work on a car." },
      {
        label: "Change status",
        result:
          "Starting work puts the car in Maintenance; finishing it makes the car available again.",
      },
    ],
  },

  "/_main/Cars/Locations": {
    intro: "Where each car was last seen.",
    actions: [{ label: "Refresh", result: "Loads the latest positions." }],
  },

  "/_main/Cars/Complaints": {
    intro: "Problems customers reported with a car.",
    actions: [
      { label: "Raise complaint", result: "Records a problem for a car and customer." },
      { label: "Assigned to me", result: "Shows complaints you are working on." },
      { label: "Click a complaint", result: "Opens it to assign, work on and resolve it." },
    ],
  },

  "/_main/Complaints/$complaintId": {
    intro: "One complaint: who is handling it, notes, and how it was resolved.",
    actions: [
      {
        label: "Assign",
        result:
          "Gives the complaint to an admin. They get a message in the bell and see it under Assigned to me.",
      },
      {
        label: "Change status",
        result:
          "Resolving it needs a resolution note. Resolving or closing it frees it from whoever was assigned.",
      },
      { label: "Notify customer", result: "Sends the customer a message about their complaint." },
      { label: "Delete", result: "Moves the complaint to the Archive with its notes and history." },
    ],
  },

  "/_main/Cars/Queries": {
    intro: "Questions customers asked about cars.",
    actions: [
      {
        label: "Add question",
        result: "Records a question someone asked at the counter or on the phone.",
      },
      { label: "Answer", result: "Saves your answer to the question." },
    ],
  },

  "/_main/Notifications": {
    intro: "Messages for customers and admins. Save a draft, then send it when it is ready.",
    actions: [
      {
        label: "New notification",
        result: "Write a message and pick who gets it. It is saved as a draft.",
      },
      { label: "Send", result: "Sends it to the people you picked straight away." },
      { label: "Delete", result: "Moves a draft to the Archive." },
    ],
    tips: [
      "Customers with a website login get a message by themselves when staff confirm or cancel their booking. Those are listed here too.",
    ],
  },

  "/_main/Admins/": {
    intro:
      "Everyone who can sign in to this panel. Only the super admin adds, edits or removes admins.",
    actions: [
      {
        label: "Add admin",
        result: "Creates their sign-in with a role. There is no public sign-up.",
      },
      {
        label: "Click an admin",
        result: "Opens their page: what they can do and what they changed.",
      },
      {
        label: "Remove",
        result:
          "They lose all access and move to the Archive. Their complaints go back to 'not assigned'.",
      },
    ],
  },

  "/_main/Admins/$adminId": {
    intro: "One admin: their role, work details, what they can do and their latest changes.",
    actions: [
      {
        label: "Edit",
        result: "Change their role, status, job title, phone and home branch (super admin only).",
      },
      {
        label: "Remove",
        result:
          "They lose all access and move to the Archive. They come back switched off if restored.",
      },
    ],
    tips: ["Nobody can change their own role or status."],
  },

  "/_main/Roles": {
    intro: "A role is a named set of permissions. Each admin has one role.",
    actions: [
      { label: "Add role", result: "A new role with the permissions you tick." },
      {
        label: "Tick / untick a permission",
        result: "Every admin with that role gains or loses it straight away.",
      },
      {
        label: "Delete role",
        result: "Moves the role to the Archive. It can be restored from there.",
      },
    ],
  },

  "/_main/TemporaryAccess": {
    intro: "Give an admin an extra permission for a while, e.g. to cover a colleague's leave.",
    actions: [
      {
        label: "Give temporary access",
        result: "Pick the admin, permission and end time (30 days at most). It ends by itself.",
      },
      { label: "Take back", result: "Ends it now. Your reason is kept." },
    ],
  },

  "/_main/Logs": {
    intro: "Every change made to the main records, newest first, with who made it and why.",
    actions: [
      { label: "Filters", result: "Show one kind of record or action." },
      { label: "Click a row", result: "Shows exactly what changed: the values before and after." },
    ],
  },

  "/_main/Archive": {
    intro: "Everything that was deleted. Nothing is deleted for good.",
    actions: [
      { label: "Filters", result: "Show one kind of record." },
      { label: "Restore", result: "Puts the record back where it was. Asks for a reason." },
    ],
    tips: ["A record can't be restored if something new now uses the same email or plate."],
  },
};
