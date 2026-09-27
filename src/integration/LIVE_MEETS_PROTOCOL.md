# Legacy LiveMeets upload contract

Derived from the supplied VB6 `mnuPURegMeetLive_Click` writer and VB.NET
`UploadLiveMeet` / `ReadLiveMeetFile` reader. This documents the existing
contract. The Competition buttons serialize a single division using
`liveMeetFile.ts` and publish it through the SOAP transport in `liveMeets.ts`.

## Transport and file structure

- ASMX method: `UploadLiveMeet(f As Byte(), fileName As String) As String`.
- The legacy client invokes SOAP and sends the file bytes with a `.pmx` filename.
- Only a returned string of `OK` (case-insensitive) indicates success.
- File records are tab-separated lines, beginning with `Version\tPML 6`, then
  `PCID\t<number>`, then Meet, Division, Team, and Lifter records.
- The reader uses `File.OpenText`; the new exporter should use UTF-8 text and
  reject embedded tabs/newlines in fields to preserve record boundaries.
- PCID is no longer used by the website. The PWA will emit the fixed 12-digit
  placeholder `100000000000`; it must not be used as meet or division identity.
- Legacy dates are `M/d/yyyy`.
- Boolean fields must serialize as `True` or `False`: the reader treats every
  value other than case-insensitive `false` as true.
- Legacy credentials are not part of this document or browser source.

## Record fields

Indexes are zero-based and include the record-type field at index 0.

Meet records have 5 fields:

| Index | Field |
| --- | --- |
| 0 | Meet |
| 1 | MeetDate |
| 2 | MeetName |
| 3 | MeetLocation |
| 4 | MeetRegion (numeric; currently absent from the PWA meet model) |

Division records have those same fields, with `Division` at index 0 and
DivisionName at index 5.

Team records have 43 fields:

| Index | Field |
| --- | --- |
| 0 | Team |
| 1–5 | MeetDate, MeetName, MeetLocation, MeetRegion, DivisionName |
| 6 | TeamName |
| 7–8 | TeamRegion, TeamDivision (reader instead looks these up in UILTeams) |
| 9–12 | TeamB, TeamPlace, TeamTie, TeamPoints |
| 13–22 | T1 through T10 |
| 23 | TAll |
| 24–25 | TeamTotalCoeffTotal, TeamAvgCoeffTotal |
| 26–27 | Total, TS |
| 28–42 | CS1 through CS15 |

Lifter records have 28 fields:

| Index | Field |
| --- | --- |
| 0 | Lifter |
| 1–5 | MeetDate, MeetName, MeetLocation, MeetRegion, DivisionName |
| 6 | TeamName |
| 7–9 | CompLastName, CompFirstName, CompNumber |
| 10–11 | CompBWT, CompBWTCoeff |
| 12–14 | CompClass, CompGroup, CompGrade |
| 15–17 | CompExtraLifter, CompGuestLifter, CompUnequippedLifter |
| 18–22 | CompLift1, CompLift2, CompLift3, CompTotal, CompTotalRank |
| 23–26 | CompLift1Coeff, CompLift2Coeff, CompLift3Coeff, CompTotalCoeff |
| 27 | CompFlag: Active = 0, manual BO = 1, SC = 2, DQ = 3, failed-attempt BO = 4 |

## Publishing scope

The legacy writer sends all boys' divisions in one file to THSPA and all girls'
divisions in another file to THSWPA. Its New Mexico mode sends both files to
the NMAA endpoint.

The supplied reader deletes all LiveMeets, LiveDivisions, LiveTeams, and
LiveLifters rows matching PCID and MeetName when it reads the Meet record.
There is no DivisionName condition on those deletes. Thus a selected-division
file would replace the other divisions under the same identity. If this exact
reader is used for NMAA, separate boys/girls uploads with the same identity
would also replace each other.

The confirmed PWA behavior is one button per THSPA/THSWPA division and replacement of only
that division. Each button is associated with its own division ID, independent
of which division is currently displayed or which weight-class tab is selected.

The user has confirmed that the server will replace only one division. This
supersedes the whole-meet behavior shown in the earlier reader. PCID is only a
placeholder. The PWA must preserve meet/division names and send only the target
division's data, independent of the currently displayed division or class.

THSPA routes to `https://thspa.us/PowerScore.asmx` and THSWPA routes to
`https://thswpa.com/PowerScore.asmx`. NMAA does not currently use LiveMeets;
neither NMAA rule set has an upload button or transport destination.

SOAP 1.1 namespaces/actions were verified from the two live service descriptions.
The transport sends UTF-8 file bytes as base64, requires an explicit `OK` result,
and does not automatically retry. Tests use mocked requests, not live uploads.
Browser uploads require CORS support for POST, Content-Type, SOAPAction, and
OPTIONS preflight. The legacy desktop credentials are not embedded in the PWA;
any current authentication requirement needs a browser-appropriate arrangement.

## Snapshot calculations

MeetRegion uses the optional host region from meet setup, defaulting to zero
when it has not been entered. Missing numeric
results are zero; missing class, grade, or unattached team names are blank.
Partial meets use the current successful best lifts and running totals. Assigned
weight classes are preserved; lifters without a class are unplaced. Missing body
weights sort after recorded body weights and have a zero coefficient.

The supplied CalculateTeamPoints routine defines TS as scoring lifter count,
CS1 through CS15 as scoring counts in association weight-class order, and T1
through T10 as scoring finish counts. Texas scoring uses 7/5/3/2/1 points, at most
12 scoring lifters per team and 3 per class. Scorers are selected by place then
body weight. Guest, extra, B team, and inactive lifters earn no team points.
TAll is zero because Texas rules do not award points beyond fifth place.
Total is team points; TeamPoints is a display string such as `7+5=12 points`.
Coefficient sums and six-decimal averages use only selected scoring lifters.
Team ranks use points, finish counts, then average coefficient total. Legacy
place points are used for these statistics, including shared individual places.

Browser CORS/authentication and end-to-end server replacement still need testing
in deployment. No live requests are made by the automated tests. The reader's
legacy interpretation of division names remains a server concern; display names
are sent unchanged and destinations use the explicit division rule set.

Do not send live meet updates merely to test the transport. Publishing replaces
the target division on the association website.
