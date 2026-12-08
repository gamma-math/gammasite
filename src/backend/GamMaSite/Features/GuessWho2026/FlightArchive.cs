using System;

namespace GamMaSite.Features.GuessWho2026;

public static class FlightArchive
{
    // One seeded random selection per research team. Kept stable for every player.
    // Departure dates are around two weeks before the December 2026 event.
    public static readonly FlightDocument[] Tickets =
    [
        new("AG26X1", "Arctic Geometry", "Abrahim Lundkjær Borgi", "Tromsø", "TOS", "Norge", "2026-11-24", "08:15", "11:40", "Oslo", "12A"),
        new("AS26X2", "Atlantic Statistics", "Anna Zielinski Holm", "New York", "JFK", "USA", "2026-11-23", "12:20", "15:10", null, "24F"),
        new("MD26X3", "Mesoamerican Dynamics", "Gustav Torp", "Mexico City", "MEX", "Mexico", "2026-11-25", "06:35", "17:15", "Amsterdam", "18C"),
        new("EA26X4", "Equatorial Algebra", "Morten Lægdsgaard Kastberg", "Singapore", "SIN", "Singapore", "2026-11-24", "13:10", "08:05 +1 dag", null, "32A"),
        new("SB26X5", "Southern Mathematical Biology", "Søren Holst Hansen", "Cape Town", "CPT", "Sydafrika", "2026-11-24", "15:45", "10:20 +1 dag", "Frankfurt", "21D"),
        new("PO26X6", "Patagonian Optimization", "Thilakshan Peter Sithamparanathan", "Ushuaia", "USH", "Argentina", "2026-11-26", "07:00", "11:35 +1 dag", "Madrid · Buenos Aires", "16A")
    ];
}

public sealed record FlightDocument(string Reference, string Team, string Passenger, string City, string Airport,
    string Country, string Date, string Departure, string Arrival, string Via, string Seat);
