"use client";

import { useParams } from "next/navigation";

import WorkoutPlanEditor from "@/components/workout/WorkoutPlanEditor";

const EditWorkoutPlanPage = () => {
  const { planId } = useParams<{ planId: string }>();

  return <WorkoutPlanEditor mode="edit" planId={planId} />;
};

export default EditWorkoutPlanPage;
