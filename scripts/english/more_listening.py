from lib import *
from drills import drill_listen

# Additional English listening practice (A1-B2). Scripts are original; no audio file yet,
# so students read the transcript (same convention as the existing drills).

TESTS = [
    # ------------------------------------------------------------------ A1
    drill_listen("skill_en_listening_cafe_order", "Listening Practice: Ordering at a Café", "A1",
        """At the café
Waiter: Hello. What would you like?
Customer: Hello. A coffee, please.
Waiter: Large or small?
Customer: Small, please. And a cheese sandwich.
Waiter: I'm sorry, we don't have cheese sandwiches today. We have chicken or tomato.
Customer: Tomato, please.
Waiter: Anything to drink with it? Water, juice?
Customer: No, thank you. Just the coffee.
Waiter: That's four pounds fifty. Please sit down. I'll bring it to your table.
Customer: Thank you. Can I pay by card?
Waiter: Yes, of course.""",
        [Q("What size coffee does the customer order?", ["Large", "Small", "Medium", "Extra large"], 1, "'Small, please.'"),
         Q("Why can't the customer have a cheese sandwich?", ["It is too expensive", "The café has no cheese sandwiches today", "The kitchen is closed", "It is too late"], 1, "'we don't have cheese sandwiches today'."),
         Q("Which sandwich does the customer choose?", ["Chicken", "Cheese", "Tomato", "Egg"], 2, "'Tomato, please.'"),
         TF("The customer orders a cold drink with the sandwich.", "False", "'No, thank you. Just the coffee.'"),
         Q("How much is the bill?", ["£3.50", "£4.50", "£5.40", "£14.50"], 1, "'four pounds fifty'."),
         TF("The customer can pay by card.", "True", "'Yes, of course.'")]),

    drill_listen("skill_en_listening_phone_number", "Listening Practice: A Phone Call about a Class", "A1",
        """Phone call to a language school
Receptionist: Good morning, Sunrise Language School.
Caller: Hello. I want to learn English. Do you have a class for beginners?
Receptionist: Yes. We have a beginners' class on Tuesday and Thursday evenings, from six to eight.
Caller: Oh, I work until six thirty. Is there a morning class?
Receptionist: There is a class on Saturday mornings, from ten to twelve.
Caller: That is good for me. How much is it?
Receptionist: It's sixty pounds a month.
Caller: OK. Can I have your address, please?
Receptionist: It's twelve King Street, next to the library.
Caller: Thank you. My name is Karim. I'll come on Friday to sign up.""",
        [Q("What does the caller want to learn?", ["French", "English", "Spanish", "German"], 1, "'I want to learn English.'"),
         Q("Why can't the caller come to the evening class?", ["It is too expensive", "He works until six thirty", "He lives far away", "It is full"], 1, "'I work until six thirty.'"),
         Q("When is the class he chooses?", ["Tuesday evening", "Thursday evening", "Saturday morning", "Friday morning"], 2, "The Saturday class 'is good for me'."),
         Q("How much does the class cost?", ["£16 a month", "£60 a month", "£12 a month", "£160 a month"], 1, "'sixty pounds a month'."),
         Q("Where is the school?", ["Next to the library", "Next to the station", "Opposite the bank", "Behind the market"], 0, "'twelve King Street, next to the library'."),
         TF("Karim will sign up on Friday.", "True", "'I'll come on Friday to sign up.'")]),

    # ------------------------------------------------------------------ A2
    drill_listen("skill_en_listening_hotel_booking", "Listening Practice: Booking a Hotel Room", "A2",
        """Telephone booking
Receptionist: Hillside Hotel, how can I help you?
Guest: Hello, I'd like to book a room for the weekend, please.
Receptionist: Of course. Which dates?
Guest: Friday the ninth to Sunday the eleventh. Two nights.
Receptionist: Let me check. I have a double room with a garden view for ninety pounds a night, or a smaller single room for sixty-five.
Guest: It's for me and my husband, so the double, please.
Receptionist: Would you like breakfast? It's an extra twelve pounds per person.
Guest: Yes, for both of us, please. What time is breakfast?
Receptionist: From seven thirty to ten on weekdays, but at the weekend it's until half past ten.
Guest: Perfect. Is there parking?
Receptionist: Yes, but it costs five pounds a day. May I have your name?
Guest: It's Julia Brandt. That's B-R-A-N-D-T.""",
        [Q("How many nights does the guest want to stay?", ["One", "Two", "Three", "Four"], 1, "Friday the ninth to Sunday the eleventh is two nights."),
         Q("Which room does she choose?", ["The single room", "The double room with a garden view", "A family room", "A room with a sea view"], 1, "'the double, please'."),
         Q("How much is breakfast for both of them for one morning?", ["£12", "£24", "£36", "£90"], 1, "£12 per person, two people."),
         Q("When does breakfast finish at the weekend?", ["10:00", "10:30", "9:30", "11:00"], 1, "'at the weekend it's until half past ten'."),
         TF("Parking at the hotel is free.", "False", "'it costs five pounds a day'."),
         Q("What is the guest's surname?", ["Brant", "Brandt", "Bryant", "Brandt-Smith"], 1, "She spells B-R-A-N-D-T.")]),

    drill_listen("skill_en_listening_lost_phone", "Listening Practice: At the Lost Property Office", "A2",
        """Lost property
Clerk: Good afternoon. Can I help you?
Man: Yes, I think I left my phone on the bus this morning.
Clerk: Which bus was it?
Man: The number 42, around eight o'clock. I got off at the park.
Clerk: What does the phone look like?
Man: It's a black phone with a blue case. There's a small crack in the corner of the screen.
Clerk: Let me look. Hmm, we have a black phone with a red case, and one with no case at all.
Man: No, neither of those. Mine has a blue case with a picture of a football on the back.
Clerk: Ah, yes, here it is. It was handed in by the driver at nine fifteen. Can you give me your name and a phone number?
Man: Of course. It's Peter Hall, and my other number is 0161 496 0721.
Clerk: And do you have any identification?
Man: Yes, my driving licence.
Clerk: Thank you. Here you are, Mr Hall.""",
        [Q("Where did the man lose his phone?", ["In a taxi", "On a bus", "In a café", "In a park"], 1, "'I left my phone on the bus this morning.'"),
         Q("What does his phone look like?", ["Black with a red case", "Black with a blue case", "White with no case", "Blue with a black case"], 1, "'a black phone with a blue case'."),
         Q("What is on the back of the case?", ["A football", "A flower", "A name", "A flag"], 0, "'a picture of a football on the back'."),
         Q("Who found the phone?", ["The clerk", "A passenger", "The bus driver", "A police officer"], 2, "'handed in by the driver'."),
         Q("What identification does the man show?", ["A passport", "A driving licence", "A student card", "A bank card"], 1, "'my driving licence'."),
         TF("The first phone the clerk shows him belongs to him.", "False", "'No, neither of those.'")]),

    drill_listen("skill_en_listening_weather_forecast", "Listening Practice: The Weather Forecast", "A2",
        """Radio weather forecast
Good evening. Here is the weather for the weekend. Tomorrow, Saturday, will start cold and foggy in most areas, with temperatures around four degrees. By late morning the fog will clear and we can expect sunshine in the south, but the north will stay cloudy with some light rain in the afternoon.
On Sunday, the weather will change. A strong wind will arrive from the west, bringing heavy rain to many parts of the country, especially in the evening. Temperatures will rise to ten degrees, which is quite mild for this time of year.
On Monday, the wind will drop and it will be dry again, but still cloudy. So if you are planning a walk or a picnic this weekend, Saturday afternoon in the south is your best choice.""",
        [Q("What will the weather be like on Saturday morning?", ["Hot and sunny", "Cold and foggy", "Windy and wet", "Warm and dry"], 1, "'cold and foggy in most areas'."),
         Q("Where will it be sunny on Saturday?", ["In the north", "In the south", "In the east", "Everywhere"], 1, "'sunshine in the south'."),
         Q("What will the weather be like on Sunday?", ["Dry and cloudy", "Foggy", "Windy with heavy rain", "Snowy"], 2, "'strong wind ... heavy rain'."),
         TF("Sunday will be colder than Saturday morning.", "False", "Sunday temperatures rise to ten degrees; Saturday starts at four."),
         Q("What is the weather on Monday?", ["Dry but cloudy", "Rainy", "Sunny", "Very windy"], 0, "'dry again, but still cloudy'."),
         Q("When is the best time for a picnic?", ["Saturday morning", "Saturday afternoon in the south", "Sunday evening", "Monday in the north"], 1, "'Saturday afternoon in the south is your best choice.'")]),

    # ------------------------------------------------------------------ B1
    drill_listen("skill_en_listening_flat_viewing", "Listening Practice: Viewing a Flat", "B1",
        """Estate agent: Come in. As you can see, the flat is on the second floor and gets a lot of light in the afternoon.
Customer: It's lovely. Is the kitchen new?
Agent: It was refitted two years ago. The oven and the fridge are included in the price. The washing machine isn't, I'm afraid, but there's a space for one.
Customer: That's fine. And what about the heating?
Agent: It's electric. Some tenants find it expensive in winter, so I'd recommend wearing a jumper rather than turning it up too high!
Customer: Ha! And how much is the rent?
Agent: It was nine hundred and fifty a month, but the owner has just reduced it to nine hundred. The deposit is one month's rent.
Customer: Is there a lot of noise from the road?
Agent: Not really. The bedroom faces the back, onto a quiet courtyard. The living room faces the street, but the windows are double-glazed.
Customer: I like it. I have a dog, though. Would that be a problem?
Agent: I'll have to ask the owner. Small dogs are usually accepted, but I can't promise anything. If you'd like to apply, I'll need your last three payslips.""",
        [Q("Which appliances come with the flat?", ["The oven and the fridge", "The washing machine only", "The oven and the washing machine", "None"], 0, "'The oven and the fridge are included'."),
         Q("What does the agent say about the heating?", ["It is gas and cheap", "It is electric and can be expensive", "It is included in the rent", "It does not work"], 1, "'electric. Some tenants find it expensive in winter'."),
         Q("What is the rent now?", ["£850", "£900", "£950", "£1,000"], 1, "'reduced it to nine hundred'."),
         Q("Which room faces the quiet courtyard?", ["The living room", "The kitchen", "The bedroom", "The bathroom"], 2, "'The bedroom faces the back, onto a quiet courtyard.'"),
         TF("The agent guarantees that the customer's dog will be allowed.", "False", "'I can't promise anything.'"),
         Q("What does the customer need to give the agent to apply?", ["A reference from a friend", "Three payslips", "A deposit now", "A copy of the dog's papers"], 1, "'I'll need your last three payslips.'")]),

    drill_listen("skill_en_listening_university_open_day", "Listening Practice: A University Open Day Talk", "B1",
        """Welcome to Riverside University's open day. My name is Dr Collins, and I'm the head of the Business School. Let me give you a quick overview of today.
First, the campus tours leave from the main entrance every thirty minutes. The first tour is at ten o'clock and the last one is at three. If you'd rather explore on your own, there are maps at the information desk.
At eleven thirty, there will be a talk in Lecture Hall B about student finance, which is useful for parents as well as students. At one o'clock, you can have lunch in the Student Café; free sandwiches are provided for everyone who registered online, but you will need to show your confirmation email.
In the afternoon, each department has a stand in the sports hall, where current students will answer your questions. Many visitors tell us that this is the most helpful part of the day, so do take your time.
Finally, if you would like to see the accommodation, minibuses will take you to the halls of residence at two and at four. Please note that the two o'clock bus is already full, so I recommend the four o'clock one. Enjoy your day!""",
        [Q("How often do campus tours leave?", ["Every 15 minutes", "Every 30 minutes", "Every hour", "Only at ten and three"], 1, "'every thirty minutes'."),
         Q("Who is the finance talk useful for?", ["Only students", "Only parents", "Students and parents", "Teachers"], 2, "'useful for parents as well as students'."),
         Q("What must visitors show to get a free sandwich?", ["Their student card", "A confirmation email", "A ticket from the desk", "Their passport"], 1, "'you will need to show your confirmation email'."),
         Q("Where can visitors ask current students questions?", ["In Lecture Hall B", "In the Student Café", "In the sports hall", "At the main entrance"], 2, "'each department has a stand in the sports hall'."),
         TF("The speaker recommends the two o'clock minibus.", "False", "It 'is already full', so he recommends four o'clock."),
         Q("What is Dr Collins' job?", ["Head of the Business School", "Head of student finance", "Open day organiser", "Accommodation manager"], 0, "'I'm the head of the Business School.'")]),

    drill_listen("skill_en_listening_radio_interview_chef", "Listening Practice: An Interview with a Young Chef", "B1",
        """Presenter: Today I'm talking to Amira Hassan, who opened her own restaurant last year at the age of twenty-six. Amira, welcome. Was it always your dream to become a chef?
Amira: Not at all! I studied economics at university. I only started cooking seriously when I spent a summer working in my uncle's kitchen. I loved the pace and the teamwork.
Presenter: And how did you find the first year of running a business?
Amira: Exhausting, honestly. I worked about seventy hours a week and made lots of mistakes. The biggest was ordering far too much fish in the first month; most of it was wasted.
Presenter: What advice would you give to someone who wants to do the same?
Amira: First, learn from people who are better than you. I spent two years in other people's restaurants before opening mine. Second, keep the menu small. When I started, I offered thirty dishes and it was chaos. Now we have eight, and they're much better.
Presenter: And what's next?
Amira: We're planning a cooking class on Sunday mornings, mainly for teenagers. I'd love to show young people that cooking can be a real career.""",
        [Q("What did Amira study at university?", ["Cooking", "Economics", "Business management", "Languages"], 1, "'I studied economics'."),
         Q("What made her start cooking seriously?", ["A television programme", "A summer working in her uncle's kitchen", "A cookery book", "A competition"], 1, "'a summer working in my uncle's kitchen'."),
         Q("What was her biggest mistake in the first month?", ["Opening too late", "Ordering too much fish", "Hiring too many staff", "Charging too little"], 1, "'ordering far too much fish'."),
         TF("Amira opened her restaurant immediately after university.", "False", "She spent two years working in other restaurants first."),
         Q("How many dishes are on the menu now?", ["Three", "Eight", "Thirty", "Eighty"], 1, "'Now we have eight'."),
         Q("Who are the Sunday cooking classes mainly for?", ["Tourists", "Retired people", "Teenagers", "Professional chefs"], 2, "'mainly for teenagers'.")]),

    # ------------------------------------------------------------------ B2
    drill_listen("skill_en_listening_lecture_sleep_teens", "Listening Practice (Lecture): Teenagers and Sleep", "B2",
        """Today I want to talk about a topic that affects almost every family: teenagers and sleep. It is a common belief that teenagers are lazy because they stay up late and are hard to wake in the morning. Research suggests that this is not the whole story.
During puberty, the body clock shifts. Teenagers produce the sleep hormone, melatonin, around two hours later than children or adults do, so they simply do not feel tired until late at night. Yet most schools start early, which means that many teenagers get only six or seven hours of sleep, whereas experts recommend between eight and ten.
The consequences are significant. Studies link chronic sleep loss to poorer concentration, more mistakes when driving, and a higher risk of anxiety and low mood. Perhaps surprisingly, there is also evidence that it affects weight, since tired people tend to crave sugary food.
Some schools have experimented with starting the day an hour later. In one large trial across several districts, attendance improved and students reported feeling less depressed, although exam results rose only slightly. Critics point out that later finishing times can conflict with sports practice and part-time jobs.
What can families do in the meantime? Evidence supports a regular bedtime, keeping phones out of the bedroom, and avoiding caffeine after lunchtime. These are modest steps, but they can make a measurable difference.""",
        [Q("According to the lecturer, why are teenagers often tired in the morning?", ["They are lazy", "Their body clock shifts later", "They eat too much sugar", "They do too much homework"], 1, "Melatonin is produced about two hours later."),
         Q("How much sleep do experts recommend for teenagers?", ["Six to seven hours", "Seven to eight hours", "Eight to ten hours", "Ten to twelve hours"], 2, "'between eight and ten'."),
         Q("Which consequence is NOT mentioned?", ["Poorer concentration", "More driving mistakes", "Higher risk of low mood", "Weaker eyesight"], 3, "Eyesight is not mentioned."),
         Q("What happened in the trial of later school start times?", ["Attendance got worse", "Exam results rose dramatically", "Attendance improved and students felt less depressed", "Nothing changed"], 2, "Attendance improved; students felt less depressed; exam results rose only slightly."),
         TF("The speaker says later finishing times cause no problems.", "False", "Critics mention conflicts with sports practice and part-time jobs."),
         Q("Which advice for families is given?", ["Keep phones out of the bedroom", "Drink coffee in the evening", "Sleep at different times each day", "Study until midnight"], 0, "'keeping phones out of the bedroom'.")]),

    drill_listen("skill_en_listening_discussion_remote_learning", "Listening Practice (Discussion): Online or In the Classroom?", "B2",
        """Host: Our topic today is whether university courses should be taught online. With me are Professor Greene, who has taught online for ten years, and Dr Okafor, who is more sceptical.
Greene: I'd say online learning has been underrated. Students can watch lectures at their own pace, pause and replay difficult parts, and fit study around work. For people who live far from a university, it's often the only realistic option.
Okafor: I don't deny the convenience, but convenience isn't the same as quality. In my experience, motivation is the real problem. Completion rates for fully online courses are often below fifty per cent. Many students miss the structure and the contact with other people.
Greene: That's partly true, but it depends on design. When courses include live seminars and group projects, completion improves considerably. The problem isn't the medium; it's courses that simply put a recorded lecture on a website.
Okafor: I'd agree with that. However, there is also the issue of assessment. It is much harder to be sure who is actually doing the exam at home.
Greene: Fair point. Many universities now use a mixture: online lectures, but exams in a supervised room.
Host: So is there any common ground?
Okafor: Yes — blended learning. Use technology for what it does well, and keep face-to-face teaching for discussion and practical work.
Greene: I couldn't agree more.""",
        [Q("What is Professor Greene's main argument for online learning?", ["It is cheaper for the university", "It is flexible and accessible", "It is easier to teach", "It requires no technology"], 1, "Own pace, replay, fit around work, suits people far from campus."),
         Q("What problem does Dr Okafor emphasise?", ["Students' motivation", "Lack of computers", "Expensive fees", "Poor internet"], 0, "'motivation is the real problem'."),
         Q("According to Greene, what improves completion rates?", ["Shorter courses", "Live seminars and group projects", "More recorded lectures", "Cheaper fees"], 1, "'live seminars and group projects'."),
         TF("Okafor thinks that cheating in online exams is not a problem.", "False", "She raises the problem of not being sure who does the exam."),
         Q("What do many universities now do about exams?", ["Cancel them", "Hold them in supervised rooms", "Make them easier", "Make them oral only"], 1, "'exams in a supervised room'."),
         Q("What do the two speakers finally agree on?", ["Online learning should replace classrooms", "Classrooms should replace online learning", "Blended learning", "Longer degrees"], 2, "Both support blended learning.")]),
]
