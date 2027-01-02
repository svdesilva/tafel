"use client";

import { useBoardSync } from "@/lib/sync/context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const MAX_SHOWN = 4;

export default function Participants() {
  const { self, others } = useBoardSync();

  const allUsers = [
    ...(self ? [{ id: "self", name: self.name, color: self.color, avatar: self.avatar }] : []),
    ...others.map((o) => ({ id: o.id, name: o.name, color: o.color, avatar: o.avatar })),
  ];

  const shown = allUsers.slice(0, MAX_SHOWN);
  const overflow = allUsers.length - MAX_SHOWN;

  return (
    <div className="absolute top-4 right-4 z-10 flex items-center gap-1" data-testid="participants">
      {shown.map((user) => (
        <Tooltip key={user.id}>
          <TooltipTrigger>
            <Avatar className="h-8 w-8 border-2" style={{ borderColor: user.color }} data-testid="participant">
              <AvatarImage src={user.avatar} />
              <AvatarFallback style={{ backgroundColor: user.color }} className="text-white text-xs font-bold">
                {(user.name || "?")[0].toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </TooltipTrigger>
          <TooltipContent>
            {user.id === "self" ? `${user.name} (You)` : user.name}
          </TooltipContent>
        </Tooltip>
      ))}
      {overflow > 0 && (
        <div className="h-8 w-8 rounded-full bg-muted border-2 border-white flex items-center justify-center text-xs font-bold text-muted-foreground">
          +{overflow}
        </div>
      )}
    </div>
  );
}
