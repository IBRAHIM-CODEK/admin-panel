import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleIcon } from "@/components/utils/GoogleIcon";
import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_registration/Login")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Login</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex justify-start flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            title="Email"
            type="email"
            placeholder="abc@example.com"
            name="email"
            id="email"
          ></Input>
        </div>

        <div className="flex justify-start flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input title="Password" name="password" id="password" placeholder="********"></Input>
        </div>
        <Button>Login</Button>
        <Button variant={"secondary"} className={"flex items-center"}>
          <GoogleIcon /> Login with Google
        </Button>
        <p>
          Don't have an Account?{" "}
          <Link to={"/Signup"} className="underline">
            Signup here
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
