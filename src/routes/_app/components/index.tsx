import { MainLayout } from "@/components/layouts";
import {
  Button,
  Calendar,
  DataTable,
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  Input,
  Skeleton,
} from "@/components/ui";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/components/")({
  component: ComponentsPage,
});

const columns = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "status", header: "Status" },
  { accessorKey: "role", header: "Role" },
];

const data = [
  { name: "John Doe", status: "Active", role: "Admin" },
  { name: "Jane Smith", status: "Offline", role: "User" },
  { name: "Bob Johnson", status: "Active", role: "Editor" },
];

function ComponentsPage() {
  return (
    <MainLayout>
      <div className="space-y-12">
        <section>
          <h2 className="text-2xl font-bold mb-6 text-brand">Buttons</h2>

          <div className="space-y-6">
            <div className="flex flex-wrap gap-4">
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
            </div>

            <div className="flex flex-wrap gap-4">
              <Button state="loading">Loading</Button>
              <Button state="success">Success</Button>
              <Button state="error">Error</Button>
              <Button state="disabled">Disabled</Button>
            </div>

            <div className="flex flex-wrap gap-4">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-bold mb-6 text-brand">Inputs</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl">
            <Input placeholder="Default input" />
            <Input placeholder="Focused input" autoFocus />
            <Input placeholder="Disabled input" disabled />
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-bold mb-6 text-brand">Table</h2>
          <DataTable columns={columns} data={data} />
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-12">
          <div>
            <h2 className="text-2xl font-bold mb-6 text-brand">Calendar</h2>
            <Calendar />
          </div>
          <div>
            <h2 className="text-2xl font-bold mb-6 text-brand">
              Drawer & Feedback
            </h2>
            <div className="flex flex-col gap-4">
              <Drawer>
                <DrawerTrigger asChild>
                  <Button variant="secondary">Open Drawer</Button>
                </DrawerTrigger>
                <DrawerContent>
                  <DrawerHeader>
                    <DrawerTitle>Are you absolutely sure?</DrawerTitle>
                    <DrawerDescription>
                      This action cannot be undone.
                    </DrawerDescription>
                  </DrawerHeader>
                  <DrawerFooter>
                    <Button>Submit</Button>
                    <DrawerClose asChild>
                      <Button variant="secondary">Cancel</Button>
                    </DrawerClose>
                  </DrawerFooter>
                </DrawerContent>
              </Drawer>
              <div className="space-y-2">
                <Skeleton className="h-4 w-[250px]" />
                <Skeleton className="h-4 w-[200px]" />
              </div>
            </div>
          </div>
        </section>
      </div>
    </MainLayout>
  );
}
