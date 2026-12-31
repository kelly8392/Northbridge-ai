# Northbridge Education Centre

## Course model

- A published `education_content` row with `content_type=course` is a course.
- Lessons are education-content rows linked through `course_id`.
- Lessons have an explicit order, optional duration and learning-objectives array.
- Published courses expose only their published lessons.
- Standalone resources remain available outside courses.
- The owner workspace creates a course first and returns its ID for subsequent lesson publishing.

## Learner progress

- Progress is keyed by lesson and activated device.
- Supported states are `not_started`, `in_progress` and `completed`.
- Members can mark a published lesson completed; the progress endpoint revalidates the device, licence, lesson and course publication state.
- Progress records are RLS-protected and not directly accessible to member clients.

## Current limitation

Resources use hosted external URLs. Private Supabase Storage uploads, signed URLs and in-app PDF/video storage are not yet implemented.
