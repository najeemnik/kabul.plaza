"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getProject, projects, type Project } from "@/data/projects";

export type ResourceTab = "warranty" | "realtor" | "contact";
export type LandTab = "buy" | "build";

interface UIContextValue {
  selectedProject: Project;
  selectProject: (id: string, scrollToFloors?: boolean) => void;
  resourceTab: ResourceTab;
  setResourceTab: (tab: ResourceTab) => void;
  landTab: LandTab;
  setLandTab: (tab: LandTab) => void;
  openResource: (tab: ResourceTab) => void;
  openLand: (tab: LandTab) => void;
  scrollTo: (id: string) => void;
}

const UIContext = createContext<UIContextValue | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0].id);
  const [resourceTab, setResourceTab] = useState<ResourceTab>("warranty");
  const [landTab, setLandTab] = useState<LandTab>("buy");

  const scrollTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.focus({ preventScroll: true });
    }
  }, []);

  const selectProject = useCallback(
    (id: string, scrollToFloors = false) => {
      setSelectedProjectId(id);
      if (scrollToFloors) {
        window.setTimeout(() => scrollTo("residence-selector"), 60);
      }
    },
    [scrollTo],
  );

  const openResource = useCallback(
    (tab: ResourceTab) => {
      setResourceTab(tab);
      window.setTimeout(() => scrollTo("resources"), 60);
    },
    [scrollTo],
  );

  const openLand = useCallback(
    (tab: LandTab) => {
      setLandTab(tab);
      window.setTimeout(() => scrollTo("land"), 60);
    },
    [scrollTo],
  );

  const value = useMemo<UIContextValue>(
    () => ({
      selectedProject: getProject(selectedProjectId),
      selectProject,
      resourceTab,
      setResourceTab,
      landTab,
      setLandTab,
      openResource,
      openLand,
      scrollTo,
    }),
    [
      selectedProjectId,
      selectProject,
      resourceTab,
      landTab,
      openResource,
      openLand,
      scrollTo,
    ],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}


export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used within UIProvider");
  return ctx;
}