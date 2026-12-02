from lib import *
from drills import drill_read

# Additional English reading practice (A1-B2). All texts are original.

TESTS = [
    # ------------------------------------------------------------------ A1
    drill_read("skill_en_reading_pool_notice", "Reading Practice: Swimming Pool Notice", "A1",
        """Greenfield Swimming Pool

Opening times
Monday to Friday: 7 a.m. – 9 p.m.
Saturday and Sunday: 9 a.m. – 6 p.m.
The pool is closed on public holidays.

Prices
Adults: £4
Children (5–15): £2
Children under 5: free

Rules
Please shower before you swim.
No food in the pool area.
Children under 8 must have an adult with them.""",
        [Q("What time does the pool open on Wednesday?", ["7 a.m.", "9 a.m.", "6 a.m.", "9 p.m."], 0, "Monday to Friday it opens at 7 a.m."),
         Q("How much is a ticket for a ten-year-old child?", ["£4", "£2", "Free", "£10"], 1, "Children aged 5–15 pay £2."),
         TF("Children under 5 pay £1.", "False", "Children under 5 are free."),
         TF("The pool is open on public holidays.", "False", "It is closed on public holidays."),
         Q("What must you do before you swim?", ["Buy food", "Have a shower", "Call the pool", "Bring an adult"], 1, "'Please shower before you swim.'"),
         TF("A seven-year-old child can swim alone.", "False", "Children under 8 must have an adult with them.")]),

    drill_read("skill_en_reading_email_new_flat", "Reading Practice: An Email from a Friend", "A1",
        """From: Sara
To: Tom
Subject: My new flat

Hi Tom,

I have a new flat! It is in the centre of town, near the park. It has two bedrooms, a small kitchen and a big living room. My bedroom is blue. The flat is on the third floor, but there is a lift.

I want to have a party on Saturday at 7 p.m. Can you come? Please bring some music. My sister Lina will make a cake.

Sara""",
        [Q("Where is Sara's new flat?", ["Near the sea", "In the centre of town", "In a village", "Next to the station"], 1, "'It is in the centre of town, near the park.'"),
         Q("How many bedrooms does the flat have?", ["One", "Two", "Three", "Four"], 1, "'It has two bedrooms.'"),
         TF("There is a lift in the building.", "True", "'... on the third floor, but there is a lift.'"),
         Q("When is the party?", ["Friday at 7 p.m.", "Saturday at 7 p.m.", "Saturday at 9 p.m.", "Sunday at 7 p.m."], 1, "'Saturday at 7 p.m.'"),
         Q("What should Tom bring?", ["A cake", "Some music", "Some food", "A present"], 1, "'Please bring some music.'"),
         TF("Sara will make the cake.", "False", "Her sister Lina will make it.")]),

    # ------------------------------------------------------------------ A2
    drill_read("skill_en_reading_room_to_rent", "Reading Practice: Room to Rent", "A2",
        """ROOM TO RENT — Manchester, near the university

A bright double room in a friendly house shared by three students. The room has a bed, a desk and a large window. You will share the kitchen and one bathroom with the other people in the house.

Rent: £420 a month. Bills (electricity, water, internet) are included. You must pay one month's rent as a deposit before you move in.

The house is a ten-minute walk from the university and five minutes from the bus stop. There is a supermarket on the corner. Smoking is not allowed inside the house. Sorry, no pets.

To arrange a visit, call Beth on 07700 900123 after 5 p.m.""",
        [Q("Who lives in the house now?", ["A family with children", "Three students", "An older couple", "Two teachers"], 1, "'a friendly house shared by three students'."),
         Q("What is included in the rent?", ["Only electricity", "Electricity, water and internet", "Food and cleaning", "Nothing"], 1, "'Bills (electricity, water, internet) are included.'"),
         Q("What must a new tenant pay before moving in?", ["Two months' rent", "A month's rent as a deposit", "£420 for the bills", "Nothing"], 1, "'one month's rent as a deposit'."),
         TF("The house is five minutes from the university.", "False", "It is a ten-minute walk; the bus stop is five minutes away."),
         TF("You can keep a cat in the house.", "False", "'Sorry, no pets.'"),
         Q("When should you phone Beth?", ["Before 5 p.m.", "After 5 p.m.", "At the weekend only", "Any time"], 1, "'call Beth ... after 5 p.m.'")]),

    drill_read("skill_en_reading_bus_timetable", "Reading Practice: A Day Trip by Bus", "A2",
        """Day trip to Whitby by coach — Saturday 14 June

Our coach leaves Leeds bus station at 8:30 a.m. and arrives in Whitby at 11:00 a.m. You will have free time until 4:30 p.m. Many visitors walk up the 199 steps to the old abbey, which has wonderful views of the sea. Do not miss the famous fish and chips on the harbour!

The coach leaves Whitby at 4:45 p.m. and returns to Leeds at about 7:15 p.m. Please be at the coach five minutes before departure. We cannot wait for late passengers.

Price: £18 per adult, £9 per child. Lunch is not included. Wear comfortable shoes and bring a coat, as it can be windy near the sea. If it rains heavily, the trip may be moved to Sunday and we will send you a text message.""",
        [Q("How long is the journey from Leeds to Whitby?", ["Two hours", "Two and a half hours", "Three hours", "Four hours"], 1, "8:30 to 11:00 is two and a half hours."),
         Q("What time must passengers be at the coach in the afternoon?", ["4:30 p.m.", "4:40 p.m.", "4:45 p.m.", "5:00 p.m."], 1, "The coach leaves at 4:45 and passengers must be there five minutes before."),
         TF("The ticket price includes lunch.", "False", "'Lunch is not included.'"),
         Q("Why should people bring a coat?", ["The coach is cold", "It can be windy by the sea", "It rains every day", "There is snow"], 1, "'it can be windy near the sea'."),
         TF("The coach will wait for passengers who are late.", "False", "'We cannot wait for late passengers.'"),
         Q("What happens if there is heavy rain?", ["The trip is cancelled and money is returned", "The trip may move to Sunday", "The coach leaves earlier", "Passengers stay on the coach"], 1, "'the trip may be moved to Sunday'.")]),

    drill_read("skill_en_reading_blog_edinburgh", "Reading Practice: A Weekend in Edinburgh", "A2",
        """My weekend in Edinburgh

Last month I visited Edinburgh with my cousin Hana. We took the train from London, which took four and a half hours, but the journey was comfortable and we watched the countryside through the window.

On Saturday we visited the castle. It was very busy, so we waited forty minutes to buy tickets. Next time I will book online. In the afternoon it started to rain, so we went into a small café and drank hot chocolate. The hot chocolate was the best I have ever had!

On Sunday the weather was much better. We walked up a hill called Arthur's Seat and could see the whole city. Then we went shopping for presents. I bought a scarf for my mother and some sweets for my little brother.

I loved the city and I want to go back in the summer, when the days are longer.""",
        [Q("How did the writer travel to Edinburgh?", ["By plane", "By train", "By coach", "By car"], 1, "'We took the train from London.'"),
         Q("Why did they wait forty minutes at the castle?", ["The castle was closed", "They needed to buy tickets and it was busy", "It was raining", "They were lost"], 1, "'It was very busy, so we waited forty minutes to buy tickets.'"),
         Q("What did they do when it rained on Saturday?", ["They went back to the hotel", "They went to a café", "They visited a museum", "They went home"], 1, "'we went into a small café'."),
         TF("The weather was better on Sunday.", "True", "'On Sunday the weather was much better.'"),
         Q("What did the writer buy for her brother?", ["A scarf", "A book", "Some sweets", "A hat"], 2, "'some sweets for my little brother'."),
         TF("The writer does not want to visit Edinburgh again.", "False", "She wants to go back in the summer.")]),

    # ------------------------------------------------------------------ B1
    drill_read("skill_en_reading_returns_policy", "Reading Practice: Online Shopping Returns", "B1",
        """Returning items bought online

Most online shops allow customers to return goods within a certain period, but the rules differ from shop to shop. At TrendWear, you can return any item within 30 days of delivery for a full refund, provided that it is unworn, unwashed and still has its original tags.

To start a return, log in to your account and select the item you want to send back. You will receive a printable label by email. The shop pays the postage for faulty items; for all other returns, a fee of £3.50 is deducted from your refund. Refunds are normally paid to the original payment method within five working days after the parcel arrives at our warehouse.

Please note that some products cannot be returned for hygiene reasons, such as swimwear and underwear, unless they are faulty. Sale items can be exchanged for a different size, but not refunded. If you are unsure about a return, our customer service team is available by chat from 9 a.m. to 6 p.m.""",
        [Q("What condition must an item be in for a full refund?", ["Washed and ironed", "Unworn with its tags", "In a new box", "Used once only"], 1, "'unworn, unwashed and still has its original tags'."),
         Q("Who pays for postage when an item is faulty?", ["The customer", "The shop", "The courier", "It is shared"], 1, "'The shop pays the postage for faulty items.'"),
         Q("How long does the refund normally take after the parcel arrives?", ["One day", "About five working days", "Two weeks", "A month"], 1, "'within five working days after the parcel arrives'."),
         TF("Swimwear can always be returned if the customer changes their mind.", "False", "It cannot be returned for hygiene reasons unless it is faulty."),
         TF("Sale items can be refunded in cash.", "False", "Sale items can be exchanged for a different size, not refunded."),
         Q("The word \"deducted\" in the text is closest in meaning to…", ["added", "taken away", "promised", "delayed"], 1, "A fee is deducted from the refund = taken away from it.")]),

    drill_read("skill_en_reading_cycling_commute", "Reading Practice: Cycling to Work", "B1",
        """In many cities, more people are choosing to cycle to work. Traffic jams, rising fuel prices and a growing interest in health are some of the reasons. A recent survey of 2,000 office workers found that those who cycled to work took, on average, fewer days off sick than those who travelled by car.

Cities have responded by building protected cycle lanes and offering schemes that let employees buy a bike at a reduced price. Some companies now provide showers and secure storage so that cyclists can arrive fresh and without worrying about theft.

However, cycling is not for everyone. Long distances, bad weather and a lack of safe roads discourage many people. Others say they need their car to drop children at school on the way to work. Experts suggest that the best solution is a mixture of options: cycling for short trips, public transport for longer ones, and cars only when necessary.""",
        [Q("What was found in the survey?", ["Cyclists earn more", "Cyclists were off sick less often", "Drivers arrive earlier", "Most workers prefer cars"], 1, "Cyclists 'took fewer days off sick' than drivers."),
         Q("How have some companies helped cyclists?", ["By paying them more", "By offering showers and secure storage", "By giving free petrol", "By shortening the working day"], 1, "'provide showers and secure storage'."),
         TF("Cycle lanes are being built in many cities.", "True", "Cities have built 'protected cycle lanes'."),
         TF("The survey asked people about their favourite bike brand.", "Not Given", "Bike brands are not mentioned."),
         Q("Which of these is NOT given as a reason against cycling?", ["Long distances", "Bad weather", "The high price of bikes", "Taking children to school"], 2, "The price of bikes is not mentioned; the others are."),
         Q("What do experts recommend?", ["Using only bicycles", "Banning cars from cities", "A mixture of transport options", "Working from home"], 2, "'the best solution is a mixture of options'.")]),

    drill_read("skill_en_reading_lost_wallet", "Reading Practice: The Lost Wallet", "B1",
        """Daniel was walking home from work when he noticed a brown leather wallet lying on the pavement. He picked it up and looked inside. There was about two hundred pounds in cash, a bank card and a photo of a young girl. There was no phone number, but he found an identity card with the name Margaret Hill and an address in the next street.

At first Daniel hesitated. He had been worried about money that month and the cash would have helped. But he thought of the photograph and remembered how he had once lost his own wallet on holiday. He walked to the address and rang the bell.

An elderly woman opened the door. When she saw the wallet, she burst into tears. She explained that the girl in the photo was her granddaughter, who lived abroad, and that she had been searching for the wallet for two hours. She tried to give Daniel a reward, but he refused. 'It's all right,' he said, 'I'm just glad you've got it back.' The next morning, a card arrived at his door with a handwritten thank-you and a small box of chocolates.""",
        [Q("What did Daniel find inside the wallet?", ["Only a bank card", "Cash, a bank card and a photograph", "A phone number and a key", "Tickets and a letter"], 1, "'about two hundred pounds in cash, a bank card and a photo of a young girl'."),
         Q("How did Daniel know where the owner lived?", ["He asked a neighbour", "He found an address on an identity card", "He called a phone number", "He checked the bank card"], 1, "The identity card had her name and address."),
         Q("Why did Daniel hesitate at first?", ["He was afraid of the dog", "He needed money himself", "He did not know the street", "He was late for work"], 1, "'He had been worried about money that month.'"),
         TF("Margaret had been looking for the wallet for two hours.", "True", "'she had been searching for the wallet for two hours'."),
         TF("Daniel accepted a reward of fifty pounds.", "False", "He refused the reward."),
         Q("What did Daniel receive the next day?", ["Money", "A thank-you card and chocolates", "A phone call", "Nothing"], 1, "'a card ... with a handwritten thank-you and a small box of chocolates'.")]),

    drill_read("skill_en_reading_volunteering", "Reading Practice: Why People Volunteer", "B1",
        """Every year, millions of people give up their free time to work for charities without being paid. Some help in shops or hospitals; others clean beaches, coach children's sports teams or deliver meals to elderly neighbours. Why do they do it?

Surveys show that the most common reason is simply a wish to help others. However, many volunteers also mention personal benefits. Young people in particular say that volunteering gives them experience that looks good on a CV and helps them to decide on a career. Retired people often say it gives their week structure and a chance to meet new friends.

Researchers have also found that volunteers tend to report higher levels of happiness. It is not clear, though, whether volunteering makes people happier or whether happier people are simply more likely to volunteer. Charities say that, whatever the answer, they could not survive without volunteers, and many are now struggling to recruit enough of them.""",
        [Q("What is the most common reason for volunteering?", ["To earn money", "A wish to help others", "To get a better job immediately", "Because friends ask them"], 1, "'the most common reason is simply a wish to help others'."),
         Q("Why do young people volunteer, according to the text?", ["To avoid school", "To get experience for their CV", "To travel abroad", "To meet celebrities"], 1, "It 'gives them experience that looks good on a CV'."),
         TF("Retired volunteers say it helps them meet new friends.", "True", "'a chance to meet new friends'."),
         TF("Researchers have proved that volunteering makes people happier.", "False", "'It is not clear ... whether volunteering makes people happier'."),
         TF("Most volunteers are under 25.", "Not Given", "The text gives no age figures."),
         Q("What problem do many charities have now?", ["Too many volunteers", "Too few volunteers", "Not enough shops", "Too much money"], 1, "Many are 'struggling to recruit enough of them'.")]),

    # ------------------------------------------------------------------ B2
    drill_read("skill_en_reading_procrastination", "Reading Practice: Why We Procrastinate", "B2",
        """Procrastination is often dismissed as laziness or poor time management, yet psychologists increasingly regard it as a problem of emotion regulation. When faced with a task that provokes anxiety, boredom or self-doubt, people tend to choose short-term relief by turning to something more pleasant, even though they know that the delay will cause them stress later.

This pattern is reinforced by what researchers call present bias: the human tendency to overvalue immediate rewards and undervalue future ones. A deadline that is three weeks away feels abstract, whereas the pleasure of checking a phone is immediate and certain. Interestingly, studies suggest that people are rarely deceived about this: most procrastinators know perfectly well that they are acting against their own interests.

Advice that merely tells people to 'try harder' is therefore of limited value. More promising strategies reduce the emotional cost of starting. Breaking a project into very small steps, committing to just five minutes of work, or removing distractions in advance make it easier to begin, and momentum often does the rest. Some researchers also recommend self-compassion: students who forgave themselves for putting off one exam were found to procrastinate less before the next.""",
        [Q("How do psychologists increasingly view procrastination?", ["As a sign of laziness", "As a problem of managing emotions", "As a result of poor memory", "As a healthy habit"], 1, "They regard it 'as a problem of emotion regulation'."),
         Q("What does 'present bias' mean?", ["Preferring gifts to money", "Overvaluing immediate rewards", "Ignoring the past", "Planning too far ahead"], 1, "'the human tendency to overvalue immediate rewards and undervalue future ones'."),
         TF("The writer says procrastinators are usually unaware that their delay is harmful.", "False", "'people are rarely deceived ... most know perfectly well'."),
         Q("Why is the advice to 'try harder' described as of limited value?", ["It makes people lazy", "It does not address the emotional difficulty of starting", "It is too expensive", "Experts disagree about it"], 1, "More promising strategies 'reduce the emotional cost of starting'."),
         Q("Which strategy is NOT mentioned in the passage?", ["Working for only five minutes", "Splitting a project into small steps", "Using a paid tutor", "Removing distractions beforehand"], 2, "Paid tutors are never mentioned."),
         Q("What did the study of students who forgave themselves find?", ["They failed the next exam", "They put off the next exam less", "They studied less overall", "They asked for more time"], 1, "They 'were found to procrastinate less before the next'.")]),

    drill_read("skill_en_reading_handwriting", "Reading Practice: The Decline of Handwriting", "B2",
        """As keyboards and touchscreens dominate schools and offices, handwriting is quietly disappearing. Several education systems have reduced the time devoted to cursive writing, arguing that children will rarely need it as adults. To some observers, this is simply progress: after all, few people regret the loss of skills such as shorthand.

Yet neuroscientists urge caution. In one experiment, adults who learned new characters by writing them by hand later recognised them more reliably than those who typed them. Brain scans showed greater activity in areas linked to reading and memory. Researchers suggest that the physical effort of forming each letter – slow though it is – forces the brain to process information more deeply than rapid typing does.

Students seem to benefit as well. In lecture settings, those who took notes by hand tended to perform better in conceptual questions than laptop users, probably because they could not transcribe everything and therefore had to summarise. Critics point out that these effects are modest and that typing offers real advantages, such as speed and legibility. The emerging consensus is not that handwriting should replace keyboards, but that schools should not abandon it altogether.""",
        [Q("Why have some education systems reduced the teaching of cursive writing?", ["It is too difficult for children", "They think children will rarely need it as adults", "Teachers dislike marking it", "It is bad for health"], 1, "They argue 'children will rarely need it as adults'."),
         Q("What did the experiment with new characters show?", ["Typing was more reliable", "Hand-writers recognised characters more reliably", "There was no difference", "Brain scans were impossible"], 1, "Hand-writers 'later recognised them more reliably'."),
         TF("According to the researchers, slow writing may make the brain process information more deeply.", "True", "The physical effort 'forces the brain to process information more deeply'."),
         Q("Why might hand note-takers do better on conceptual questions?", ["They write faster", "They have to summarise rather than copy", "They sit nearer the lecturer", "They read the notes twice"], 1, "'they could not transcribe everything and therefore had to summarise'."),
         TF("The critics claim that handwriting has no benefits at all.", "False", "They say the effects are 'modest', not non-existent."),
         Q("What is the 'emerging consensus'?", ["Handwriting should replace keyboards", "Keyboards should be banned", "Schools should not abandon handwriting altogether", "Shorthand should return"], 2, "'schools should not abandon it altogether'.")]),

    drill_read("skill_en_reading_vertical_farms", "Reading Practice: Vertical Farms", "B2",
        """In warehouses on the edges of several major cities, lettuce, herbs and strawberries are being grown without soil or sunlight. These 'vertical farms' stack trays of plants in tall racks, supply nutrients through water and replace the sun with energy-efficient LED lights. Because the environment is fully controlled, crops can be harvested all year round and are largely free of pests, which means that pesticides are rarely needed.

Supporters argue that the method could ease pressure on farmland and reduce the distance food travels to consumers. Indoor farms also use considerably less water than conventional fields, since most of it is recycled. For cities that import much of their fresh produce, a farm a few kilometres away is an attractive prospect.

Nevertheless, the industry faces serious obstacles. The lights and climate control consume large amounts of electricity, and unless this comes from renewable sources, the environmental benefits are questionable. Furthermore, the technology works best for fast-growing leafy crops; staples such as wheat and rice remain far too costly to grow indoors. Several well-known start-ups have already closed, and analysts caution that vertical farming is likely to complement, rather than replace, traditional agriculture.""",
        [Q("How do vertical farms replace sunlight?", ["With mirrors", "With LED lights", "With heaters", "With open roofs"], 1, "They use 'energy-efficient LED lights'."),
         Q("Why are pesticides rarely needed?", ["Plants are genetically changed", "The environment is controlled and largely free of pests", "Insects are poisoned by lights", "Workers remove pests by hand"], 1, "'largely free of pests, which means that pesticides are rarely needed'."),
         TF("Indoor farms use more water than conventional fields.", "False", "They use 'considerably less water'."),
         Q("What is the main environmental concern about vertical farms?", ["They need a lot of electricity", "They take up too much land", "They pollute rivers", "They need many workers"], 0, "'consume large amounts of electricity'."),
         TF("Wheat and rice can already be grown cheaply indoors.", "False", "They 'remain far too costly to grow indoors'."),
         Q("What do analysts expect?", ["Vertical farms will replace fields", "Vertical farms will disappear", "Vertical farms will complement traditional agriculture", "Prices of lettuce will double"], 2, "It 'is likely to complement, rather than replace, traditional agriculture'.")]),
]
