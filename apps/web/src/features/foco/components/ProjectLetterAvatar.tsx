import { Glyph } from "../../../components/tf/Glyph";

type ProjectLetterAvatarProps = {
  name: string;
  color: string;
  size?: number;
  radius?: number;
  className?: string;
};

/** @deprecated Use Glyph from components/tf — kept for gradual migration. */
export function ProjectLetterAvatar({
  name,
  color,
  size = 36,
  radius,
}: ProjectLetterAvatarProps) {
  return <Glyph label={name} color={color} size={size} radius={radius} />;
}
