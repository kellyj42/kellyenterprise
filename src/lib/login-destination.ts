export function getSafeLoginDestination(destination: string | null): string {
  if (
    destination &&
    destination.startsWith("/") &&
    !destination.startsWith("//") &&
    destination !== "/login" &&
    destination !== "/"
  ) {
    return destination;
  }
  return "/dashboard";
}
