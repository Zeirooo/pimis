import { RadioCard, RadioGroup } from "@/components/ui/choice";
import { roleDescription, roleLabel, type Role } from "@/domain/roles";

const roles: Role[] = ["staf", "manajer", "admin"];

export const RoleChoice = ({
  value,
  onChange,
  disabled,
  labelledBy,
}: {
  value: Role;
  onChange: (role: Role) => void;
  disabled?: boolean;
  labelledBy: string;
}) => (
  <RadioGroup
    aria-labelledby={labelledBy}
    value={value}
    disabled={disabled}
    onValueChange={(next) => onChange(next as Role)}
    className="grid gap-3"
  >
    {roles.map((role) => (
      <RadioCard
        key={role}
        value={role}
        title={roleLabel[role]}
        description={roleDescription[role]}
      />
    ))}
  </RadioGroup>
);
