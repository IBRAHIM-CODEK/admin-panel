// ---------------------------------------------------------------------
// The outermost layout: wraps every page in the app. It adds the loading
// bar, and the page shown for an address that doesn't exist.
// ---------------------------------------------------------------------
import { createRootRoute, Outlet, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { GlobalLoadingBar } from "@/components/layout/GlobalLoadingBar";

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: GlobalNotFound,
});

function RootLayout() {
  return (
    <div className="min-h-screen text-white">
      <GlobalLoadingBar />
      <Outlet />
    </div>
  );
}

function GlobalNotFound() {
  const router = useRouter();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-2xl font-bold">OOPS! Route Not Found</h1>
      <Button size="lg" onClick={() => router.history.back()}>
        Go Back
      </Button>
    </div>
  );
}
//Some things for you to add in the system:
//Handover and return inspections	Odometer out/in and a maintenance "inspection" type only
//Rental agreement	Nothing found
//Invoices, receipts and tax	Payment records only
//Automatic extra charges	Manual extra_charge entries
//Flexible pricing	Daily rate and discount
//Licence expiry checks	Nothing found for customers
//Traffic fines	Nothing found
//Expiry alerts	Partial: ExpiryDate.tsx shows a warning for car registration and insurance, but I found no reminders
//Reports and exports	Partial: dashboard charts, including revenue, but I found no CSV export or utilisation report
//Lets add a drag and drop view too in here where it makes sense and let the users choose whatever view they choose to work with. Lets say the cars tab can be viewed as a kanabn drag and drop view... I think
//Add functionality to add workers and their details. Other than admins and supports. Categorize them by branch. What operation do the perform on their job on that branch? Whether they are a permanent employee or a contractural and so on.
//Add more details for car management. Like insurance things
//Fix the icon in the sidebar header. That is behaving unexpectedly.
//Add more details and finer control/management for payments. Currently, it is just a generic CRUD or approve reject.
//Add more details and finer control/management for branches. Currently, it is just a generic CRUD. I want you to actually add things that car rental systems do for handling branches.
//Add reports and anaytics. Relating to finance and growth of the busines. The reports and analytics should be in much detail and should be exportable in CSV or XLSX
//Add and improve the admin and other roles like support control/management
//Improve the deletion in the system, don't delete anything permanently from the database.
//Add tooltips and guidance components for any interaction in the system so the user of the system knows what happens or will happen when this operation is performed
//Be a senior professional penetration tester and penetrate the system. Make it iterative, what I mean by this is, first find all of the causes and vulnerbilities in iterative manner and then go towards the solution. After penetration, record and report the causes. After that fix the causes and then report how did you fix the causes.
//I have added the Reports and Analytics Tab in the sidebar. Make those pages accordingly and refactor the home page to exclude things that are not needed now due to existance of these two pages. I have also now added the pages for Reports and Analytics. They are just copies of the Home page. You can now make your changes there.
