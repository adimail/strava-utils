import { queryOptions } from "@tanstack/react-query";

export interface User {
  id: number;
  name: string;
  username: string;
  email: string;
  address: {
    city: string;
  };
  company: {
    name: string;
  };
}

export async function fetchUsers(): Promise<User[]> {
  const response = await fetch("https://jsonplaceholder.typicode.com/users");
  if (!response.ok) throw new Error("Network response was not ok");
  return response.json();
}

export const usersQueryOptions = () =>
  queryOptions({
    queryKey: ["users"],
    queryFn: fetchUsers,
  });
