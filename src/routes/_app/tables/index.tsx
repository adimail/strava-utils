import { type User, usersQueryOptions } from "@/api/users";
import { MainLayout } from "@/components/layouts";
import { Button, DataTable, TableSkeleton } from "@/components/ui";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { type ErrorComponentProps, createFileRoute, useRouter } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { Suspense } from "react";

const columns: ColumnDef<User>[] = [
  {
    accessorKey: "id",
    header: "ID",
    cell: (info) => (
      <span className="font-mono text-brand">#{info.getValue() as number}</span>
    ),
  },
  {
    accessorKey: "name",
    header: "Full Name",
  },
  {
    accessorKey: "email",
    header: "Email Address",
  },
  {
    accessorKey: "company.name",
    header: "Organization",
    cell: (info) => (
      <div className="px-2 py-1 rounded bg-muted text-xs inline-block border border-border">
        {info.getValue() as string}
      </div>
    ),
  },
];

function UsersTable() {
  const { data } = useSuspenseQuery(usersQueryOptions());
  return <DataTable columns={columns} data={data} />;
}

function TablesPage() {
  const queryClient = useQueryClient();

  const handleRefresh = () => {
    // resetQueries clears the cache, forcing useSuspenseQuery to suspend 
    // and show the fallback skeleton
    queryClient.resetQueries({ queryKey: ["users"] });
  };

  return (
    <MainLayout>
      <div className="flex items-end justify-between mb-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">
            User Management
          </h1>
          <p className="text-text-secondary">
            View and manage all registered users within your organization.
          </p>
        </div>
        <Button variant="secondary" onClick={handleRefresh}>
          Refresh
        </Button>
      </div>

      <Suspense fallback={<TableSkeleton columns={4} rows={8} />}>
        <UsersTable />
      </Suspense>
    </MainLayout>
  );
}

function TablesError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <MainLayout>
      <div className="flex flex-col gap-2 mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-text-primary">
          User Management
        </h1>
        <p className="text-text-secondary">
          View and manage all registered users within your organization.
        </p>
      </div>

      <div className="p-12 rounded-xl border border-red-900/20 bg-red-900/5 text-red-500 text-center">
        <p className="font-medium">Failed to load user data</p>
        <p className="text-sm opacity-80 mt-2">{error.message}</p>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="mt-4 text-sm underline opacity-80 hover:opacity-100 cursor-pointer"
        >
          Try again
        </button>
      </div>
    </MainLayout>
  );
}

export const Route = createFileRoute("/_app/tables/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(usersQueryOptions()),
  errorComponent: TablesError,
  component: TablesPage,
});