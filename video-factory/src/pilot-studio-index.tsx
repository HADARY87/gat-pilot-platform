import React from "react";
import { Composition, registerRoot } from "remotion";
import { DerivativeWhiteboardStudio } from "./DerivativeWhiteboardStudio";

const StudioRoot: React.FC = () => (
  <Composition
    id="DerivativeWhiteboardStudio"
    component={DerivativeWhiteboardStudio}
    durationInFrames={4860}
    fps={30}
    width={1080}
    height={1920}
  />
);

registerRoot(StudioRoot);
