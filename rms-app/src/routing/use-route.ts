import { useState, useEffect } from "react";
import { currentRoute, onRouteChange } from "./navigation";
export function useRoute() {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => onRouteChange(() => setRoute(currentRoute())), []);
  return route;
}
