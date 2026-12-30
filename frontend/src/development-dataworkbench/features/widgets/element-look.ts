import { createContext, useContext } from "react";

import type { ElementLook } from "@/development-dataworkbench/domain/element-look";

/** How the author wants the element round it drawn. The widget bodies read it, so nothing in between hands it on. */
export const ElementLookContext = createContext<ElementLook>({});
export const useElementLook = () => useContext(ElementLookContext);
