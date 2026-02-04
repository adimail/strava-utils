import { type FC, memo } from "react";

export interface IconProps {
  className?: string;
  size?: number | string;
}

export const createIcon = (Component: FC<IconProps>) => {
  const Memoized = memo(Component);
  Memoized.displayName = Component.name;
  return Memoized;
};
