# 필요한 이미지 목록 (GPT 이미지 생성용)

현재 게임에 있는 그림은 캐릭터 2장(`src/assets/characters/character-01.png`, `character-02.png`)과 기숙사 배경 낮/밤 2장(`배경낮.png`, `배경밤.png`)뿐입니다. 아래는 프린세스메이커식 연출(활동 장면, 이벤트 대화, 표정 변화)에 필요한 그림입니다. 우선순위 1부터 만들면 됩니다.

## 0. 모든 그림에 붙일 공통 프롬프트

생성할 때마다 아래 문단을 앞에 붙이고, 기존 그림 2장(캐릭터 1장 + 기숙사 배경 낮)을 참고 이미지로 함께 올리세요. 그래야 그림체가 맞습니다.

```text
Korean webtoon / chibi game illustration style, matching the attached reference images exactly:
clean dark-navy outlines (2-3px), flat cel shading with one soft shadow tone, soft pastel blue and
warm wood palette, slightly desaturated, no gradients on characters, no text, no watermark,
no logo. Characters are Korean high-school seniors at a science boarding school, big head
(about 1:3 head-to-body), simple round glasses on the main character.
```

- 캐릭터·소품 그림은 **투명 배경 PNG**로 요청하세요("transparent background, PNG, full body, centered").
- 배경 그림은 기존 배경과 같은 **1536×1024(3:2)**, 사람 없이 요청하세요("no people").
- 글자가 들어간 그림은 만들지 마세요. 글자는 게임에서 넣습니다.

## 1순위 — 주인공 표정 (캐릭터 2명 × 6장 = 12장)

기존 캐릭터와 **같은 포즈·같은 크기·같은 옷**으로 표정만 바꿉니다. 캐릭터 이미지를 참고로 올리고 "same character, same pose, same outfit, same canvas size, only change the facial expression"을 꼭 붙이세요.

| 파일 이름                  | 표정      | 프롬프트 끝에 붙일 문장                                         |
| -------------------------- | --------- | --------------------------------------------------------------- |
| `{boy,girl}-smile.png`     | 기쁨      | gentle happy smile, eyes slightly closed                        |
| `{boy,girl}-tired.png`     | 지침·피곤 | droopy half-closed eyes, dark circles, slumped shoulders        |
| `{boy,girl}-stressed.png`  | 스트레스  | anxious frown, sweat drop on temple, tense shoulders            |
| `{boy,girl}-surprised.png` | 놀람      | wide eyes, small open mouth, hands slightly raised              |
| `{boy,girl}-focused.png`   | 집중      | determined serious look, holding an open textbook               |
| `{boy,girl}-sleepy.png`    | 졸림(밤)  | yawning, rubbing one eye, wearing a hoodie over the same outfit |

## 2순위 — 이벤트 대화용 등장인물 (투명 배경, 전신 6장)

이벤트 장면에서 주인공 옆에 서는 인물입니다. "standing, full body, facing slightly left, transparent background"를 붙이세요.

| 파일 이름                  | 인물        | 설명                                                                                |
| -------------------------- | ----------- | ----------------------------------------------------------------------------------- |
| `npc-teacher-math.png`     | 수학 선생님 | middle-aged Korean male teacher, cardigan, holding a mug, calm smile                |
| `npc-teacher-science.png`  | 과학 선생님 | Korean female teacher in a white lab coat, short hair, clipboard                    |
| `npc-teacher-homeroom.png` | 담임 선생님 | Korean male teacher in his 40s, blazer, friendly but tired look                     |
| `npc-roommate.png`         | 룸메이트    | Korean high-school student, messy hair, gym clothes, holding a snack                |
| `npc-crush.png`            | 좋아하는 애 | Korean high-school student, school uniform, shy smile, holding a banana-milk carton |
| `npc-professor.png`        | 면접 교수   | bald Korean professor with glasses, brown suit, arms crossed, strict expression     |

## 3순위 — 배경 (1536×1024, 사람 없음, 8장)

| 파일 이름               | 장소                                  | 프롬프트                                                                                                        |
| ----------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `bg-home-room.png`      | 방학 중 집 방 (겨울·여름 방학 오프닝) | small Korean apartment bedroom, desk with laptop and textbooks, single bed, window with city view               |
| `bg-classroom.png`      | 교실                                  | Korean high-school classroom, rows of desks, green chalkboard, afternoon light                                  |
| `bg-study-hall.png`     | 본관 자습실 (자습·스터디)             | quiet self-study hall with partitioned desks and desk lamps, evening                                            |
| `bg-academy.png`        | 해냄학원 강의실                       | small private academy lecture room, whiteboard full of math formulas, fluorescent lights                        |
| `bg-teacher-office.png` | 교무실·상담실 (선생님 상담·추천서)    | teachers' office corner with a consultation table, bookshelves, potted plant                                    |
| `bg-interview-room.png` | 대학 면접장                           | university professor's office, wooden desk, bookshelves, large window, formal atmosphere                        |
| `bg-jeju.png`           | 제주 자연 탐사 (생물 전공)            | Jeju island volcanic coast and green field, Hallasan mountain in the distance, sunny                            |
| `bg-dorm-christmas.png` | 12월 기숙사 (결과 발표)               | the attached dorm room background redecorated for Christmas: string lights, small tree, snow outside the window |

`bg-dorm-christmas.png`는 기존 `배경낮.png`를 참고 이미지로 올리고 "same room, same camera angle"을 붙이세요.

## 4순위 — 한 주 진행 활동 장면 (정사각형 768×768, 12장)

한 주 진행 중 칸마다 뜨는 작은 장면입니다(프린세스메이커의 일정 진행 화면). 주인공(남학생 기준)을 참고 이미지로 올리고 "small vignette scene, square, the same main character doing the activity, simple background"를 붙이세요. 여학생 버전은 나중에 같은 방식으로 만듭니다.

| 파일 이름           | 활동             | 장면                                                                           |
| ------------------- | ---------------- | ------------------------------------------------------------------------------ |
| `act-study.png`     | 과목 공부        | studying at a desk with a textbook and notes, pencil in hand                   |
| `act-task.png`      | 할 일(과제)      | typing a report on a laptop, papers spread around                              |
| `act-sleep.png`     | 호실 휴식        | sleeping on the lower bunk bed, blanket, moon outside                          |
| `act-exercise.png`  | 가벼운 운동      | jogging on a school track in a hoodie                                          |
| `act-game.png`      | 친구와 게임      | playing a handheld game with a friend on the floor, laughing                   |
| `act-out.png`       | 외출·회식        | eating tteokbokki with friends at a small restaurant                           |
| `act-group.png`     | 스터디           | three students studying together around one table                              |
| `act-academy.png`   | 학원 수업        | sitting in a crowded academy lecture, teacher at whiteboard                    |
| `act-teacher.png`   | 선생님 상담      | talking with a teacher across a desk, holding a document                       |
| `act-interview.png` | 면접 연습        | standing and speaking in front of two seated classmates acting as interviewers |
| `act-csat.png`      | 수능 자습        | solving a thick mock-exam booklet, timer on the desk                           |
| `act-work.png`      | 아르바이트(방학) | working at a convenience-store counter in a uniform vest                       |

## 5순위 — 결말 그림 (1536×1024, 6장)

현재 게임의 결말 6종입니다. 주인공을 참고 이미지로 올리세요.

| 파일 이름          | 결말       | 장면                                                                                                |
| ------------------ | ---------- | --------------------------------------------------------------------------------------------------- |
| `end-college.png`  | 대학 진학  | standing in front of a university gate in spring with cherry blossoms, holding an acceptance letter |
| `end-retry.png`    | 재도전     | studying alone in a winter study cafe at night, determined                                          |
| `end-parttime.png` | 아르바이트 | first day at a cafe job, apron, a bit nervous                                                       |
| `end-startup.png`  | 창업       | presenting an app on a laptop to a small group, launch party balloons                               |
| `end-prison.png`   | 감옥       | comedic chibi scene sitting behind cartoon bars with a sweat drop (light, not dark)                 |
| `end-leave.png`    | 휴학       | walking out of the school gate with a backpack, calm cloudy sky                                     |

## 넣는 방법

만든 그림은 `src/assets/` 아래에 표의 파일 이름 그대로 넣어 주세요(캐릭터 표정은 `src/assets/characters/`). 연결 코드는 그림이 들어오면 작업합니다. 그림이 없는 동안에는 기존 캐릭터·배경에 어둡게 하기·확대 효과로 대신합니다.
