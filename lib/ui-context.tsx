"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Project } from "@/data/projects";

export type ResourceTab = "warranty" | "realtor" | "contact";
export type LandTab = "buy" | "build";

interface UIContextValue {
  projectList: Project[];
  selectedProject: Project | null;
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
const EMPTY_PROJECTS: Project[] = [];

export function UIProvider({
  children,
  initialProjects,
  initialProjectId,
  initialResourceTab,
}: {
  children: ReactNode;
  initialProjects?: Project[];
  initialProjectId?: string;
  initialResourceTab?: ResourceTab;
}) {
  const projectList = initialProjects ?? EMPTY_PROJECTS;
  const [selectedProjectId, setSelectedProjectId] = useState(
    projectList.some(project => project.id === initialProjectId) ? initialProjectId! : projectList[0]?.id ?? "",
  );
  const [resourceTab, setResourceTab] = useState<ResourceTab>(initialResourceTab ?? "warranty");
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
      projectList,
      selectedProject:
        projectList.find((project) => project.id === selectedProjectId) ??
        projectList[0] ??
        null,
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
      projectList,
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