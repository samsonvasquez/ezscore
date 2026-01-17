import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") || "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""
);

interface SeriesEntry {
  boatId: string;
  racePoints: number[];
  races: Array<{ points: number; raceId: string }>;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { regattaId } = await req.json();

    if (!regattaId) {
      return new Response(
        JSON.stringify({ error: "regattaId required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get regatta details
    const { data: regattaData, error: regattaError } = await supabase
      .from("regattas")
      .select("*")
      .eq("id", regattaId)
      .single();

    if (regattaError) throw regattaError;

    // Get all races in this regatta
    const { data: races, error: racesError } = await supabase
      .from("races")
      .select("id")
      .eq("regatta_id", regattaId);

    if (racesError) throw racesError;
    if (!races || races.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "No races in regatta" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const raceIds = races.map(r => r.id);

    // Get all entries for these races with their boat data
    const { data: entries, error: entriesError } = await supabase
      .from("race_entries")
      .select("id, boat_id, race_id")
      .in("race_id", raceIds);

    if (entriesError) throw entriesError;

    const entryIds = entries?.map(e => e.id) || [];

    // Get all race results
    const { data: results, error: resultsError } = await supabase
      .from("race_results")
      .select("*")
      .in("race_entry_id", entryIds);

    if (resultsError) throw resultsError;

    // Group results by rating system
    const systems = new Set<string>();
    results?.forEach(r => systems.add(r.rating_system));

    // Calculate series standings for each system
    for (const system of systems) {
      const systemResults = results?.filter(r => r.rating_system === system) || [];
      const throwouts = regattaData.num_throwouts || 0;

      // Build boat points map
      const boatPoints = new Map<string, SeriesEntry>();

      for (const result of systemResults) {
        const entry = entries?.find(e => e.id === result.race_entry_id);
        if (!entry) continue;

        const boatId = entry.boat_id;
        if (!boatPoints.has(boatId)) {
          boatPoints.set(boatId, {
            boatId,
            racePoints: [],
            races: [],
          });
        }

        const boat = boatPoints.get(boatId)!;
        const points = result.position || 0;
        boat.races.push({ points, raceId: entry.race_id });
        boat.racePoints.push(points);
      }

      // Calculate total points with throwouts
      const standings = Array.from(boatPoints.values())
        .map(boat => {
          const racesCounted = Math.max(1, boat.racePoints.length - throwouts);
          const sorted = [...boat.racePoints].sort((a, b) => a - b);
          const countedPoints = sorted.slice(0, racesCounted).reduce((a, b) => a + b, 0);

          return {
            boatId: boat.boatId,
            totalPoints: countedPoints,
            racesSailed: boat.racePoints.length,
            racesCounted,
            pointsDetail: sorted,
          };
        })
        .sort((a, b) => {
          if (a.totalPoints !== b.totalPoints) {
            return a.totalPoints - b.totalPoints;
          }
          // RRS tiebreaker: discard worst score and compare
          const aWithout = a.pointsDetail.slice(0, -1).reduce((x, y) => x + y, 0);
          const bWithout = b.pointsDetail.slice(0, -1).reduce((x, y) => x + y, 0);
          return aWithout - bWithout;
        });

      // Delete existing series results for this regatta/system
      await supabase
        .from("series_results")
        .delete()
        .eq("regatta_id", regattaId)
        .eq("rating_system", system);

      // Insert new series results
      const seriesRecords = standings.map((entry, idx) => ({
        regatta_id: regattaId,
        boat_id: entry.boatId,
        rating_system: system,
        total_points: entry.totalPoints,
        races_sailed: entry.racesSailed,
        races_counted: entry.racesCounted,
        series_position: idx + 1,
      }));

      const { error: insertError } = await supabase
        .from("series_results")
        .insert(seriesRecords);

      if (insertError) throw insertError;
    }

    return new Response(
      JSON.stringify({ success: true, systems: Array.from(systems) }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});